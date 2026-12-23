<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\PlaceOrderRequest;
use App\Http\Resources\OrderResource;
use App\Http\Resources\PublicOrderResource;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Notifications\OrderPlaced;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\CartPricing;
use App\Support\OrderNumber;
use Illuminate\Database\Eloquent\Builder;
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
        $order = DB::transaction(function () use ($request, $restaurant, $cartToken, $attributes): Order {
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
                throw ValidationException::withMessages([
                    'cart' => 'A valid cart is required to place an order.',
                ]);
            }

            $cartItems = $cart->items()->lockForUpdate()->get();
            $summary = CartPricing::summarize($cart);
            if ($cartItems->isEmpty() || count($summary['items']) !== $cartItems->count()) {
                throw ValidationException::withMessages([
                    'cart' => 'The cart is empty or contains unavailable products.',
                ]);
            }

            $order = Order::query()->create([
                'restaurant_id' => $cart->restaurant_id,
                'restaurant_table_id' => $cart->restaurant_table_id,
                'order_number' => OrderNumber::generate(),
                'tracking_token' => Str::random(64),
                'fulfillment_type' => $cart->fulfillment_type,
                'status' => OrderStatus::Placed,
                'customer_name' => $attributes['customer_name'] ?? null,
                'customer_phone' => $attributes['customer_phone'] ?? null,
                'note' => $attributes['note'] ?? null,
                'currency' => $summary['currency'],
                'subtotal' => $summary['subtotal'],
                'total' => $summary['total'],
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
                ],
                $summary['items'],
            ));

            AuditLog::query()->create([
                'restaurant_id' => $restaurant->id,
                'user_id' => null,
                'action' => 'order.placed',
                'entity_type' => Order::class,
                'entity_id' => $order->id,
                'metadata' => ['order_number' => $order->order_number],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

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

        CacheVersion::bump("restaurant:{$restaurant->id}:content");

        return ApiResponse::success((new OrderResource($order))->resolve($request), status: 201);
    }

    public function show(Request $request, string $order_number): JsonResponse
    {
        $trackingToken = $request->query('token');

        if (! is_string($trackingToken) || $trackingToken === '') {
            abort(404);
        }

        $order = Order::query()
            ->withoutGlobalScope('restaurant')
            ->with(['restaurant', 'table'])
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
            ->get());

        return $order;
    }
}
