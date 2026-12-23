<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\FulfillmentType;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Pagination\CursorPagination;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StaffOrderController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [Order::class, $restaurant]);

        $perPage = CursorPagination::resolvePerPage($request, 10);
        $cursor = CursorPagination::resolveCursor($request, ['placed_at', 'id']);

        $query = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->with(['table', 'items']);

        $status = trim((string) $request->query('status', ''));
        if ($status !== '' && in_array($status, array_column(OrderStatus::cases(), 'value'), true)) {
            $query->where('status', $status);
        }

        $type = trim((string) $request->query('type', ''));
        if ($type !== '' && in_array($type, array_column(FulfillmentType::cases(), 'value'), true)) {
            $query->where('fulfillment_type', $type);
        }

        $search = mb_strtolower(trim((string) $request->query('q', '')));
        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder->whereRaw('LOWER(order_number) LIKE ?', ["%{$search}%"])
                    ->orWhereRaw('LOWER(customer_name) LIKE ?', ["%{$search}%"])
                    ->orWhereRaw('LOWER(customer_phone) LIKE ?', ["%{$search}%"]);
            });
        }

        $paginator = $query
            ->orderByDesc('placed_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            OrderResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function summary(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [Order::class, $restaurant]);

        $placedCount = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('status', OrderStatus::Placed->value)
            ->whereNull('opened_at')
            ->count();

        return ApiResponse::success(['placed_count' => $placedCount]);
    }

    public function show(Request $request, Restaurant $restaurant, string $order): JsonResponse
    {
        $order = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($order)
            ->with(['table', 'items'])
            ->firstOrFail();

        $this->authorize('view', $order);

        if ($order->opened_at === null) {
            $order->opened_at = now();
            $order->save();
        }

        return ApiResponse::success((new OrderResource($order))->resolve($request));
    }

    public function updateStatus(
        UpdateOrderStatusRequest $request,
        Restaurant $restaurant,
        string $order,
    ): JsonResponse {
        $targetStatus = OrderStatus::from($request->validated('status'));

        $updated = DB::transaction(function () use ($request, $restaurant, $order, $targetStatus): Order|false {
            $record = Order::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($order)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorize('update', $record);

            $currentStatus = $record->status;
            if (! $currentStatus->canTransitionTo($targetStatus)) {
                return false;
            }

            $record->status = $targetStatus;
            $record->save();

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'order.status_updated',
                'entity_type' => Order::class,
                'entity_id' => $record->id,
                'metadata' => [
                    'from' => $currentStatus->value,
                    'to' => $targetStatus->value,
                    'order_number' => $record->order_number,
                ],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            return $record;
        });

        if ($updated === false) {
            $currentStatus = Order::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($order)
                ->firstOrFail()
                ->status;

            return ApiResponse::error(
                'invalid_status_transition',
                "Cannot change order status from {$currentStatus->value} to {$targetStatus->value}.",
                422,
            );
        }

        $updated->load(['table', 'items']);

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }
}
