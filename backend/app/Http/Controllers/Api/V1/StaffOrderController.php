<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\FulfillmentType;
use App\Enums\KitchenTaskStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\MarkOrderItemUnavailableRequest;
use App\Http\Requests\RejectOrderRequest;
use App\Http\Requests\ServeOrderItemRequest;
use App\Http\Requests\UpdateKitchenTaskStatusRequest;
use App\Http\Requests\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Orders\OrderItemExceptionService;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Pagination\CursorPagination;
use Carbon\CarbonImmutable;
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
            ->with(['table', 'items.kitchenTasks', 'items.exception', 'itemExceptions.actor']);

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

    public function overview(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [Order::class, $restaurant]);

        $timezone = $restaurant->timezone ?: 'Asia/Dhaka';
        $localNow = CarbonImmutable::now($timezone);
        $todayStartUtc = $localNow->startOfDay()->utc()->toDateTimeString();
        $todayEndUtc = $localNow->startOfDay()->addDay()->utc()->toDateTimeString();

        $aggregates = DB::table('orders')
            ->where('restaurant_id', $restaurant->id)
            ->selectRaw(
                'COUNT(*) as total_orders,
                COALESCE(SUM(CASE WHEN status NOT IN (?, ?) THEN 1 ELSE 0 END), 0) as non_cancelled_count,
                AVG(CASE WHEN status NOT IN (?, ?) THEN total END) as average_order_value,
                COALESCE(SUM(CASE WHEN placed_at >= ? AND placed_at < ? THEN 1 ELSE 0 END), 0) as today_orders,
                COALESCE(SUM(CASE WHEN placed_at >= ? AND placed_at < ? AND status NOT IN (?, ?) THEN total ELSE 0 END), 0) as today_revenue',
                [
                    OrderStatus::Rejected->value,
                    OrderStatus::Cancelled->value,
                    OrderStatus::Rejected->value,
                    OrderStatus::Cancelled->value,
                    $todayStartUtc,
                    $todayEndUtc,
                    $todayStartUtc,
                    $todayEndUtc,
                    OrderStatus::Rejected->value,
                    OrderStatus::Cancelled->value,
                ],
            )
            ->first();

        $statusCounts = array_fill_keys(array_column(OrderStatus::cases(), 'value'), 0);
        $groupedStatuses = DB::table('orders')
            ->where('restaurant_id', $restaurant->id)
            ->select('status')
            ->selectRaw('COUNT(*) as aggregate')
            ->groupBy('status')
            ->get();
        foreach ($groupedStatuses as $grouped) {
            $status = (string) $grouped->status;
            if (array_key_exists($status, $statusCounts)) {
                $statusCounts[$status] = (int) $grouped->aggregate;
            }
        }

        $dayCounts = [];
        for ($offset = 6; $offset >= 0; $offset--) {
            $dayStartLocal = $localNow->startOfDay()->subDays($offset);
            $dayEndLocal = $dayStartLocal->addDay();
            $count = DB::table('orders')
                ->where('restaurant_id', $restaurant->id)
                ->where('placed_at', '>=', $dayStartLocal->utc()->toDateTimeString())
                ->where('placed_at', '<', $dayEndLocal->utc()->toDateTimeString())
                ->count();
            $dayCounts[] = [
                'date' => $dayStartLocal->toDateString(),
                'count' => $count,
            ];
        }

        $recentOrders = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->with(['table', 'items.kitchenTasks'])
            ->orderByDesc('placed_at')
            ->orderByDesc('id')
            ->limit(20)
            ->get();

        return ApiResponse::success([
            'today_orders' => (int) ($aggregates->today_orders ?? 0),
            'today_revenue' => (float) ($aggregates->today_revenue ?? 0),
            'average_order_value' => (float) ($aggregates->average_order_value ?? 0),
            'total_orders' => (int) ($aggregates->total_orders ?? 0),
            'non_cancelled_count' => (int) ($aggregates->non_cancelled_count ?? 0),
            'pending_count' => (int) ($statusCounts[OrderStatus::Placed->value] ?? 0),
            'status_counts' => $statusCounts,
            'day_counts' => $dayCounts,
            'recent_orders' => OrderResource::collection($recentOrders)->resolve($request),
        ]);
    }

    public function show(Request $request, Restaurant $restaurant, string $order): JsonResponse
    {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('view', $record);

        return ApiResponse::success((new OrderResource($record))->resolve($request));
    }

    public function open(Request $request, Restaurant $restaurant, string $order): JsonResponse
    {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('view', $record);

        if ($record->opened_at === null) {
            $record->opened_at = now();
            $record->save();
        }

        return ApiResponse::success((new OrderResource($record))->resolve($request));
    }

    public function updateStatus(
        UpdateOrderStatusRequest $request,
        Restaurant $restaurant,
        string $order,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $targetStatus = OrderStatus::from($request->validated('status'));
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('update', $record);
        $updated = $targetStatus === OrderStatus::Cancelled
            ? $workflow->cancel(
                $record,
                $request->user(),
                (string) $request->validated('reason'),
                (string) $request->validated('request_source'),
            )
            : $workflow->legacyTransition($record, $targetStatus, $request->user());

        if ($updated === false) {
            $currentOrder = Order::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($order)
                ->firstOrFail();

            if ($targetStatus === OrderStatus::Completed && $currentOrder->status === OrderStatus::Served) {
                return ApiResponse::error(
                    'completion_requirements_not_met',
                    'All items must be served, the bill must be fully settled, and no refund action may remain before completion.',
                    422,
                );
            }

            if ($targetStatus === OrderStatus::Cancelled) {
                return ApiResponse::error(
                    'invalid_order_cancellation',
                    'The order cannot be cancelled after serving, billing, or payment has started.',
                    422,
                );
            }

            return ApiResponse::error(
                'invalid_status_transition',
                "Cannot change order status from {$currentOrder->status->value} to {$targetStatus->value}.",
                422,
            );
        }

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }

    public function reject(
        RejectOrderRequest $request,
        Restaurant $restaurant,
        string $order,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('reject', $record);
        $updated = $workflow->reject(
            $record,
            $request->user(),
            (string) $request->validated('reason'),
            (string) $request->validated('request_source'),
        );

        if ($updated === false) {
            return ApiResponse::error(
                'invalid_order_rejection',
                'Only a placed or confirmed order can be rejected.',
                422,
            );
        }

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }

    public function confirm(
        Request $request,
        Restaurant $restaurant,
        string $order,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('confirm', $record);
        $updated = $workflow->confirm($record, $request->user());

        if ($updated === false) {
            return ApiResponse::error('invalid_order_transition', 'Only a pending order can be confirmed.', 422);
        }

        return ApiResponse::success((new OrderResource($updated)->resolve($request)));
    }

    public function acceptKitchen(
        Request $request,
        Restaurant $restaurant,
        string $order,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('acceptKitchen', $record);
        $updated = $workflow->acceptKitchen($record, $request->user());

        if ($updated === false) {
            return ApiResponse::error(
                'invalid_kitchen_acceptance',
                'Kitchen can accept an order only after restaurant confirmation.',
                422,
            );
        }

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }

    public function updateKitchenTask(
        UpdateKitchenTaskStatusRequest $request,
        Restaurant $restaurant,
        string $order,
        string $task,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('updateKitchenTask', $record);
        $updated = $workflow->updateKitchenTask(
            $record,
            $task,
            KitchenTaskStatus::from($request->validated('status')),
            $request->user(),
        );

        if ($updated === false) {
            return ApiResponse::error(
                'invalid_kitchen_task_transition',
                'The kitchen task cannot make that status transition.',
                422,
            );
        }

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }

    public function serveItem(
        ServeOrderItemRequest $request,
        Restaurant $restaurant,
        string $order,
        string $item,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('serve', $record);
        $updated = $workflow->serveItem(
            $record,
            $item,
            $request->validated('quantity'),
            $request->user(),
        );

        if ($updated === false) {
            return ApiResponse::error(
                'invalid_serving_transition',
                'The item is not ready to serve or the quantity exceeds the remaining amount.',
                422,
            );
        }

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }

    public function markItemUnavailable(
        MarkOrderItemUnavailableRequest $request,
        Restaurant $restaurant,
        string $order,
        string $item,
        OrderItemExceptionService $exceptions,
    ): JsonResponse {
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('update', $record);
        $orderItem = $record->items()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($item)
            ->firstOrFail();
        $updated = $exceptions->markUnavailable(
            $record,
            $orderItem,
            $request->user(),
            (string) $request->validated('reason'),
            (string) $request->validated('consent_method'),
        );

        if ($updated === false) {
            return ApiResponse::error(
                'order_exception_conflict',
                'The item cannot be marked unavailable after kitchen work, billing, payment, or serving has started, or when it is the last active item.',
                409,
            );
        }

        return ApiResponse::success((new OrderResource($updated))->resolve($request));
    }

    private function scopedOrder(Restaurant $restaurant, string $order): Order
    {
        return Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($order)
            ->with(['table', 'items.kitchenTasks', 'items.exception', 'itemExceptions.actor'])
            ->firstOrFail();
    }
}
