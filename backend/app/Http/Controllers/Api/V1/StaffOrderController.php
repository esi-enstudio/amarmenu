<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\FulfillmentType;
use App\Enums\KitchenTaskStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ServeOrderItemRequest;
use App\Http\Requests\UpdateKitchenTaskStatusRequest;
use App\Http\Requests\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Pagination\CursorPagination;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffOrderController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [Order::class, $restaurant]);

        $perPage = CursorPagination::resolvePerPage($request, 10);
        $cursor = CursorPagination::resolveCursor($request, ['placed_at', 'id']);

        $query = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->with(['table', 'items.kitchenTasks']);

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
            ->with(['table', 'items.kitchenTasks'])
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
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $targetStatus = OrderStatus::from($request->validated('status'));
        $record = $this->scopedOrder($restaurant, $order);
        $this->authorize('update', $record);
        $updated = $workflow->legacyTransition($record, $targetStatus, $request->user());

        if ($updated === false) {
            $currentOrder = Order::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($order)
                ->with('items')
                ->firstOrFail();

            if (
                $targetStatus === OrderStatus::Completed
                && $currentOrder->status === OrderStatus::Served
                && ! $this->completionRequirementsMet($currentOrder)
            ) {
                return ApiResponse::error(
                    'completion_requirements_not_met',
                    'All items must be served and all payment must be settled before completion.',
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

    private function scopedOrder(Restaurant $restaurant, string $order): Order
    {
        return Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($order)
            ->with(['table', 'items.kitchenTasks'])
            ->firstOrFail();
    }

    private function completionRequirementsMet(Order $order): bool
    {
        if ($order->payment_status !== OrderPaymentStatus::Paid) {
            return false;
        }

        $items = $order->items()->lockForUpdate()->get();

        return $items->isNotEmpty() && $items->every(
            fn ($item): bool => $item->served_quantity >= $item->quantity,
        );
    }
}
