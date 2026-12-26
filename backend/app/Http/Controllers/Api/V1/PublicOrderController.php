<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\KitchenAcceptanceStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RealtimeEventType;
use App\Http\Controllers\Controller;
use App\Http\Requests\PlaceOrderRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\PublicOrderResource;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderIdempotencyKey;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Notifications\OrderPlaced;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\CartPricing;
use App\Support\OrderNumber;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PublicOrderController extends Controller
{
    public function store(PlaceOrderRequest $request, string $slug): JsonResponse
    {
        $restaurant = Restaurant::query()->active()->where('slug', $slug)->firstOrFail();
        $cartToken = $request->header('X-Cart-Token');

        if (! is_string($cartToken) || $cartToken === '') {
            throw ValidationException::withMessages([
                'cart' => 'A valid cart is required to place an order.',
            ]);
        }

        $attributes = $request->validated();
        $requestedIdempotencyKey = trim((string) $request->header('Idempotency-Key', ''));
        if ($requestedIdempotencyKey !== '' && strlen($requestedIdempotencyKey) > 255) {
            return ApiResponse::error(
                'validation_error',
                'The idempotency key may not exceed 255 characters.',
                422,
                'Idempotency-Key',
            );
        }

        $idempotencyKey = $requestedIdempotencyKey !== ''
            ? $requestedIdempotencyKey
            : 'cart:'.hash('sha256', $cartToken);
        $requestHash = hash('sha256', json_encode([
            'cart_token' => $cartToken,
            'payload' => $attributes,
        ], JSON_THROW_ON_ERROR));

        $existing = $this->resolveIdempotency($restaurant, $idempotencyKey, $requestHash);
        if ($existing instanceof JsonResponse) {
            return $existing;
        }
        if ($existing instanceof Order) {
            return ApiResponse::success($this->orderPlacementData($this->loadPublicOrderItems($existing), $request));
        }

        try {
            $order = DB::transaction(function () use (
                $request,
                $restaurant,
                $cartToken,
                $attributes,
                $idempotencyKey,
                $requestHash,
            ): Order|JsonResponse {
                $cart = Cart::query()
                    ->with('table')
                    ->where('restaurant_id', $restaurant->id)
                    ->where('token', $cartToken)
                    ->where(function (Builder $query): void {
                        $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
                    })
                    ->lockForUpdate()
                    ->first();

                if ($cart === null) {
                    $replay = $this->resolveIdempotency($restaurant, $idempotencyKey, $requestHash);
                    if ($replay instanceof Order) {
                        return $replay;
                    }
                    if ($replay instanceof JsonResponse) {
                        return $replay;
                    }

                    throw ValidationException::withMessages([
                        'cart' => 'A valid cart is required to place an order.',
                    ]);
                }

                $replay = $this->resolveIdempotency($restaurant, $idempotencyKey, $requestHash);
                if ($replay instanceof Order) {
                    return $replay;
                }
                if ($replay instanceof JsonResponse) {
                    return $replay;
                }

                $cartItems = $cart->items()->lockForUpdate()->get();
                $summary = CartPricing::summarize($cart);
                if ($cartItems->isEmpty() || count($summary['items']) !== $cartItems->count()) {
                    throw ValidationException::withMessages([
                        'cart' => 'The cart is empty or contains unavailable products.',
                    ]);
                }

                if (
                    $this->exceedsOrderDecimalColumn($summary['subtotal'])
                    || $this->exceedsOrderDecimalColumn($summary['total'])
                ) {
                    throw ValidationException::withMessages([
                        'cart' => 'The order total exceeds the supported amount.',
                    ]);
                }

                if ($cart->table !== null) {
                    app(OrderWorkflowService::class)->markTableOccupied(
                        $cart->table,
                        'table.status.updated:cart:'.$cart->id,
                    );
                }

                $order = Order::query()->create([
                    'restaurant_id' => $cart->restaurant_id,
                    'restaurant_table_id' => $cart->restaurant_table_id,
                    'order_number' => OrderNumber::generate(),
                    'tracking_token' => Str::random(64),
                    'fulfillment_type' => $cart->fulfillment_type,
                    'status' => OrderStatus::Placed,
                    'kitchen_status' => KitchenAcceptanceStatus::Waiting,
                    'payment_status' => OrderPaymentStatus::Unpaid,
                    'customer_name' => $attributes['customer_name'] ?? null,
                    'customer_phone' => $attributes['customer_phone'] ?? null,
                    'note' => $attributes['note'] ?? null,
                    'currency' => $summary['currency'],
                    'subtotal' => $summary['subtotal'],
                    'total' => $summary['total'],
                    'discount_amount' => '0.00',
                    'tax_amount' => '0.00',
                    'service_charge_amount' => '0.00',
                    'placed_at' => now(),
                ]);

                $order->items()->createMany(array_map(
                    fn (array $item): array => [
                        'restaurant_id' => $cart->restaurant_id,
                        'menu_product_id' => $item['product_id'],
                        'product_name' => $item['name'],
                        'quantity' => $item['quantity'],
                        'unit_price' => $item['unit_price'],
                        'line_total' => $item['line_total'],
                        'special_instructions' => $item['special_instructions'],
                    ],
                    $summary['items'],
                ));

                OrderIdempotencyKey::query()->create([
                    'restaurant_id' => $restaurant->id,
                    'key' => $idempotencyKey,
                    'request_hash' => $requestHash,
                    'order_id' => $order->id,
                ]);

                $workflow = app(OrderWorkflowService::class);
                $workflow->recordInitialOrderStatus($order);
                $workflow->createKitchenTasks($order);

                $auditLog = AuditLog::query()->create([
                    'restaurant_id' => $restaurant->id,
                    'user_id' => null,
                    'action' => 'order.placed',
                    'entity_type' => Order::class,
                    'entity_id' => $order->id,
                    'metadata' => ['order_number' => $order->order_number],
                    'ip_address' => $request->ip(),
                    'created_at' => now(),
                ]);

                app(RealtimeOutboxWriter::class)->record(
                    $restaurant,
                    RealtimeEventType::OrderPlaced,
                    'order.placed:audit_log:'.$auditLog->id,
                    'order',
                    $order->id,
                );

                $cart->delete();

                $order = $this->loadPublicOrderItems($order);
                $restaurant->activeOwners()
                    ->with('user')
                    ->get()
                    ->each(function (RestaurantMember $membership) use ($restaurant, $order): void {
                        $membership->user?->notify(new OrderPlaced($restaurant, $order));
                    });

                return $order;
            });
        } catch (QueryException $exception) {
            if (
                str_contains($exception->getMessage(), 'order_idempotency_keys')
            ) {
                $replay = $this->resolveIdempotency($restaurant, $idempotencyKey, $requestHash);
                if ($replay instanceof JsonResponse) {
                    return $replay;
                }
                if ($replay instanceof Order) {
                    return ApiResponse::success(
                        $this->orderPlacementData($this->loadPublicOrderItems($replay), $request),
                    );
                }
            }

            throw $exception;
        }

        if ($order instanceof JsonResponse) {
            return $order;
        }

        CacheVersion::bump("restaurant:{$restaurant->id}:content");

        return ApiResponse::success(
            $this->orderPlacementData($order, $request),
            status: $order->wasRecentlyCreated ? 201 : 200,
        );
    }

    public function show(Request $request, string $order_number): JsonResponse
    {
        $trackingToken = $request->query('token');

        if (! is_string($trackingToken) || $trackingToken === '') {
            abort(404);
        }

        $order = Order::query()
            ->withoutGlobalScope('restaurant')
            ->with(['restaurant', 'table', 'items.kitchenTasks', 'items.exception'])
            ->where('order_number', $order_number)
            ->where('tracking_token', $trackingToken)
            ->firstOrFail();

        return ApiResponse::success((new PublicOrderResource($this->loadPublicOrderItems($order)))->resolve($request));
    }

    private function loadPublicOrderItems(Order $order): Order
    {
        $order->loadMissing(['restaurant', 'table']);
        $order->setRelation('items', OrderItem::query()
            ->withoutGlobalScope('restaurant')
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->with(['kitchenTasks', 'exception'])
            ->get());

        return $order;
    }

    private function orderPlacementData(Order $order, Request $request): array
    {
        $data = (new OrderResource($order))->resolve($request);
        $data['tracking_token'] = $order->tracking_token;

        return $data;
    }

    private function resolveIdempotency(
        Restaurant $restaurant,
        string $key,
        string $requestHash,
    ): Order|JsonResponse|null {
        $record = OrderIdempotencyKey::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('key', $key)
            ->first();

        if ($record === null) {
            return null;
        }

        if (! hash_equals($record->request_hash, $requestHash)) {
            return ApiResponse::error(
                'idempotency_key_reused',
                'This idempotency key has already been used with a different request.',
                409,
            );
        }

        $order = Order::query()
            ->withoutGlobalScope('restaurant')
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($record->order_id)
            ->first();

        if ($order === null) {
            return ApiResponse::error(
                'idempotency_order_missing',
                'The original order for this idempotency key is unavailable.',
                409,
            );
        }

        return $order;
    }

    private function exceedsOrderDecimalColumn(string $amount): bool
    {
        $wholeAmount = ltrim(explode('.', $amount, 2)[0], '0');

        return strlen($wholeAmount) > 10;
    }
}
