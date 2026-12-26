<?php

namespace App\Support\Orders;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\KitchenTaskStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RealtimeEventType;
use App\Enums\RestaurantTableStatus;
use App\Models\AuditLog;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemStatusHistory;
use App\Models\OrderStatusHistory;
use App\Models\PaymentAllocation;
use App\Models\RefundRequest;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderWorkflowService
{
    public function __construct(
        private readonly PaymentLedgerBalance $balances,
        private readonly OrderReceiptService $receipts,
        private readonly RealtimeOutboxWriter $outbox,
    ) {}

    public function confirm(Order $order, User $actor): Order|false
    {
        return DB::transaction(function () use ($order, $actor): Order|false {
            $lockedOrder = $this->lockedOrder($order);
            if ($lockedOrder->status !== OrderStatus::Placed) {
                return false;
            }

            $this->changeOrderStatus($lockedOrder, OrderStatus::Confirmed, $actor);
            $lockedOrder->confirmed_at = now();
            $lockedOrder->save();

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    public function legacyTransition(Order $order, OrderStatus $targetStatus, User $actor): Order|false
    {
        if ($targetStatus === OrderStatus::Completed) {
            return $this->complete($order, $actor);
        }

        return DB::transaction(function () use ($order, $targetStatus, $actor): Order|false {
            $lockedOrder = $this->lockedOrder($order);
            if (
                ! $lockedOrder->status->canTransitionTo($targetStatus)
                || in_array($targetStatus, [OrderStatus::Rejected, OrderStatus::Cancelled], true)
            ) {
                return false;
            }

            if ($targetStatus === OrderStatus::Confirmed) {
                $lockedOrder->confirmed_at = now();
                $lockedOrder->save();
            } elseif ($targetStatus === OrderStatus::Preparing) {
                if ($lockedOrder->status === OrderStatus::Placed) {
                    $this->changeOrderStatus($lockedOrder, OrderStatus::Confirmed, $actor);
                    $lockedOrder->confirmed_at = now();
                    $lockedOrder->save();
                }

                if ($lockedOrder->kitchen_status === KitchenAcceptanceStatus::Waiting) {
                    $lockedOrder->kitchen_status = KitchenAcceptanceStatus::Accepted;
                    $lockedOrder->save();
                    $this->recordKitchenAcceptance($lockedOrder, $actor, 'legacy_adapter');
                }

                $this->transitionLegacyKitchenTasks($lockedOrder, KitchenTaskStatus::Preparing, $actor);
            } elseif ($targetStatus === OrderStatus::Ready) {
                $this->transitionLegacyKitchenTasks($lockedOrder, KitchenTaskStatus::Ready, $actor);
                if ($lockedOrder->items()->exists() && ! $this->allKitchenTasksReady($lockedOrder)) {
                    return false;
                }
            } elseif ($targetStatus === OrderStatus::Served) {
                if ($lockedOrder->items()->exists() && ! $this->allKitchenTasksReady($lockedOrder)) {
                    return false;
                }

                $this->serveAllItems($lockedOrder, $actor);
            }

            $this->changeOrderStatus($lockedOrder, $targetStatus, $actor);

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    public function reject(
        Order $order,
        User $actor,
        string $reason,
        string $requestSource = 'staff_decision',
    ): Order|false {
        return DB::transaction(function () use ($order, $actor, $reason, $requestSource): Order|false {
            $this->lockTableForOrder($order);
            $lockedOrder = $this->lockedOrder($order);
            if (
                ! in_array($lockedOrder->status, [OrderStatus::Placed, OrderStatus::Confirmed], true)
                || $this->hasBillingOrPayment($lockedOrder)
            ) {
                return false;
            }

            $this->changeOrderStatus($lockedOrder, OrderStatus::Rejected, $actor, [
                'reason' => $reason,
                'request_source' => $requestSource,
            ]);
            $lockedOrder->rejected_at = now();
            $lockedOrder->rejection_reason = $reason;
            $lockedOrder->save();

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    public function cancel(
        Order $order,
        User $actor,
        string $reason,
        string $requestSource,
    ): Order|false {
        return DB::transaction(function () use ($order, $actor, $reason, $requestSource): Order|false {
            $this->lockTableForOrder($order);
            $lockedOrder = $this->lockedOrder($order);
            $allowedStatuses = [
                OrderStatus::Placed,
                OrderStatus::Confirmed,
                OrderStatus::Preparing,
                OrderStatus::Ready,
            ];

            if (
                ! in_array($lockedOrder->status, $allowedStatuses, true)
                || $this->hasBillingOrPayment($lockedOrder)
                || OrderItem::query()
                    ->where('restaurant_id', $lockedOrder->restaurant_id)
                    ->where('order_id', $lockedOrder->id)
                    ->where('served_quantity', '>', 0)
                    ->exists()
            ) {
                return false;
            }

            $this->changeOrderStatus($lockedOrder, OrderStatus::Cancelled, $actor, [
                'reason' => $reason,
                'request_source' => $requestSource,
            ]);

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    private function lockTableForOrder(Order $order): void
    {
        if ($order->restaurant_table_id === null) {
            return;
        }

        RestaurantTable::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->whereKey($order->restaurant_table_id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function hasBillingOrPayment(Order $order): bool
    {
        return $order->payment_status !== OrderPaymentStatus::Unpaid
            || TableBillOrder::query()
                ->where('restaurant_id', $order->restaurant_id)
                ->where('order_id', $order->id)
                ->exists()
            || PaymentAllocation::query()
                ->where('restaurant_id', $order->restaurant_id)
                ->where('order_id', $order->id)
                ->exists();
    }

    public function acceptKitchen(Order $order, User $actor): Order|false
    {
        return DB::transaction(function () use ($order, $actor): Order|false {
            $lockedOrder = $this->lockedOrder($order);
            if (
                $lockedOrder->status !== OrderStatus::Confirmed
                || $lockedOrder->kitchen_status !== KitchenAcceptanceStatus::Waiting
            ) {
                return false;
            }

            $lockedOrder->kitchen_status = KitchenAcceptanceStatus::Accepted;
            $lockedOrder->save();

            $this->recordKitchenAcceptance($lockedOrder, $actor);

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    public function updateKitchenTask(
        Order $order,
        string $taskId,
        KitchenTaskStatus $targetStatus,
        User $actor,
    ): Order|false {
        return DB::transaction(function () use ($order, $taskId, $targetStatus, $actor): Order|false {
            $lockedOrder = $this->lockedOrder($order);
            if (
                $lockedOrder->kitchen_status !== KitchenAcceptanceStatus::Accepted
                || ! in_array($lockedOrder->status, [OrderStatus::Confirmed, OrderStatus::Preparing], true)
            ) {
                return false;
            }

            $task = KitchenTask::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_id', $lockedOrder->id)
                ->whereKey($taskId)
                ->lockForUpdate()
                ->firstOrFail();
            $currentStatus = $task->status;

            if (! $currentStatus->canTransitionTo($targetStatus)) {
                return false;
            }

            $task->status = $targetStatus;
            $task->save();
            $history = OrderItemStatusHistory::query()->create([
                'restaurant_id' => $lockedOrder->restaurant_id,
                'order_id' => $lockedOrder->id,
                'order_item_id' => $task->order_item_id,
                'kitchen_task_id' => $task->id,
                'actor_id' => $actor->id,
                'workflow' => 'preparation',
                'from_status' => $currentStatus->value,
                'to_status' => $targetStatus->value,
                'source' => 'workflow',
                'created_at' => now(),
            ]);
            $this->outbox->record(
                $lockedOrder->restaurant,
                RealtimeEventType::KitchenTaskUpdated,
                'kitchen.task.updated:order_item_status_history:'.$history->id,
                'order',
                $lockedOrder->id,
            );

            $allTasks = KitchenTask::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_id', $lockedOrder->id)
                ->where('status', '!=', KitchenTaskStatus::Cancelled->value)
                ->get();

            if ($allTasks->isNotEmpty() && $allTasks->every(
                fn (KitchenTask $kitchenTask): bool => $kitchenTask->status === KitchenTaskStatus::Ready,
            )) {
                $this->changeOrderStatus($lockedOrder, OrderStatus::Ready, $actor);
            } elseif (
                $targetStatus === KitchenTaskStatus::Preparing
                && $lockedOrder->status === OrderStatus::Confirmed
            ) {
                $this->changeOrderStatus($lockedOrder, OrderStatus::Preparing, $actor);
            }

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    public function serveItem(Order $order, string $itemId, int $quantity, User $actor): Order|false
    {
        return DB::transaction(function () use ($order, $itemId, $quantity, $actor): Order|false {
            $lockedOrder = $this->lockedOrder($order);
            if (! in_array($lockedOrder->status, [OrderStatus::Ready, OrderStatus::Served], true)) {
                return false;
            }

            $item = OrderItem::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_id', $lockedOrder->id)
                ->whereKey($itemId)
                ->lockForUpdate()
                ->firstOrFail();
            if ($item->exception()->exists()) {
                return false;
            }
            $tasks = KitchenTask::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_item_id', $item->id)
                ->get();

            if (
                $tasks->isEmpty()
                || $tasks->contains(fn (KitchenTask $task): bool => $task->status !== KitchenTaskStatus::Ready)
                || $quantity > $item->quantity - $item->served_quantity
            ) {
                return false;
            }

            $previousQuantity = $item->served_quantity;
            $item->served_quantity += $quantity;
            $item->save();
            $history = OrderItemStatusHistory::query()->create([
                'restaurant_id' => $lockedOrder->restaurant_id,
                'order_id' => $lockedOrder->id,
                'order_item_id' => $item->id,
                'actor_id' => $actor->id,
                'workflow' => 'serving',
                'from_status' => $this->servingStatus($previousQuantity, $item->quantity),
                'to_status' => $this->servingStatus($item->served_quantity, $item->quantity),
                'quantity' => $quantity,
                'source' => 'workflow',
                'created_at' => now(),
            ]);
            $this->outbox->record(
                $lockedOrder->restaurant,
                RealtimeEventType::OrderItemServed,
                'order.item.served:order_item_status_history:'.$history->id,
                'order',
                $lockedOrder->id,
            );

            $items = OrderItem::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_id', $lockedOrder->id)
                ->whereDoesntHave('exception')
                ->get();
            if ($items->isNotEmpty() && $items->every(
                fn (OrderItem $orderItem): bool => $orderItem->served_quantity >= $orderItem->quantity,
            )) {
                $this->changeOrderStatus($lockedOrder, OrderStatus::Served, $actor);
            }

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        });
    }

    public function updateTableStatus(
        RestaurantTable $table,
        RestaurantTableStatus $targetStatus,
        User $actor,
    ): RestaurantTable|false {
        return DB::transaction(function () use ($table, $targetStatus, $actor): RestaurantTable|false {
            $lockedTable = RestaurantTable::query()
                ->where('restaurant_id', $table->restaurant_id)
                ->whereKey($table->id)
                ->lockForUpdate()
                ->firstOrFail();
            $currentStatus = $lockedTable->status;

            if (
                in_array($targetStatus, [RestaurantTableStatus::Available, RestaurantTableStatus::Cleaning], true)
                && $this->hasUnsettledOrders($lockedTable)
            ) {
                return false;
            }

            if (! $currentStatus->canTransitionTo($targetStatus)) {
                return false;
            }

            $lockedTable->status = $targetStatus;
            $lockedTable->save();
            $auditLog = AuditLog::query()->create([
                'restaurant_id' => $lockedTable->restaurant_id,
                'user_id' => $actor->id,
                'action' => 'restaurant_table.status_updated',
                'entity_type' => RestaurantTable::class,
                'entity_id' => $lockedTable->id,
                'metadata' => ['from' => $currentStatus->value, 'to' => $targetStatus->value],
                'ip_address' => request()->ip(),
                'created_at' => now(),
            ]);
            $this->outbox->record(
                $lockedTable->restaurant,
                RealtimeEventType::TableStatusUpdated,
                'table.status.updated:audit_log:'.$auditLog->id,
                'restaurant_table',
                $lockedTable->id,
            );

            return $lockedTable->fresh();
        });
    }

    public function markTableOccupied(RestaurantTable $table, string $sourceReference): void
    {
        $lockedTable = RestaurantTable::query()
            ->where('restaurant_id', $table->restaurant_id)
            ->whereKey($table->id)
            ->lockForUpdate()
            ->firstOrFail();

        if (in_array($lockedTable->status, [
            RestaurantTableStatus::BillRequested,
            RestaurantTableStatus::PaymentPending,
            RestaurantTableStatus::Cleaning,
        ], true)) {
            abort(409, 'This table is not accepting new orders.');
        }

        $statusChanged = $lockedTable->status !== RestaurantTableStatus::Occupied;
        $lockedTable->status = RestaurantTableStatus::Occupied;
        $lockedTable->save();
        if ($statusChanged) {
            $this->outbox->record(
                $lockedTable->restaurant,
                RealtimeEventType::TableStatusUpdated,
                $sourceReference,
                'restaurant_table',
                $lockedTable->id,
            );
        }
    }

    public function recordInitialOrderStatus(Order $order): void
    {
        OrderStatusHistory::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'order_id' => $order->id,
            'from_status' => null,
            'to_status' => $order->status->value,
            'source' => 'workflow',
            'metadata' => ['order_number' => $order->order_number],
            'created_at' => now(),
        ]);
    }

    public function createKitchenTasks(Order $order): void
    {
        $items = $order->items()->with('menuProduct.kitchenStations')->get();

        foreach ($items as $item) {
            $stations = $item->menuProduct?->kitchenStations()
                ->where('kitchen_stations.restaurant_id', $order->restaurant_id)
                ->where('kitchen_stations.is_active', true)
                ->get() ?? collect();

            if ($stations->isEmpty()) {
                $generalStationId = (string) Str::uuid();
                DB::table('kitchen_stations')->insertOrIgnore([
                    'id' => $generalStationId,
                    'restaurant_id' => $order->restaurant_id,
                    'name' => 'General Kitchen',
                    'is_general' => true,
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $stations = KitchenStation::query()
                    ->where('restaurant_id', $order->restaurant_id)
                    ->where('is_general', true)
                    ->get();
            }

            foreach ($stations as $station) {
                KitchenTask::query()->create([
                    'restaurant_id' => $order->restaurant_id,
                    'order_id' => $order->id,
                    'order_item_id' => $item->id,
                    'kitchen_station_id' => $station->id,
                    'station_name' => $station->name,
                    'status' => KitchenTaskStatus::Pending,
                ]);
            }
        }
    }

    private function lockedOrder(Order $order): Order
    {
        return Order::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->whereKey($order->id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function recordKitchenAcceptance(Order $order, User $actor, ?string $source = null): void
    {
        $metadata = ['order_number' => $order->order_number];
        if ($source !== null) {
            $metadata['source'] = $source;
        }

        $auditLog = AuditLog::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'user_id' => $actor->id,
            'action' => 'order.kitchen_accepted',
            'entity_type' => Order::class,
            'entity_id' => $order->id,
            'metadata' => $metadata,
            'ip_address' => request()->ip(),
            'created_at' => now(),
        ]);
        $this->outbox->record(
            $order->restaurant,
            RealtimeEventType::KitchenTaskUpdated,
            'kitchen.task.updated:audit_log:'.$auditLog->id,
            'order',
            $order->id,
        );
    }

    private function changeOrderStatus(
        Order $order,
        OrderStatus $targetStatus,
        User $actor,
        array $metadata = [],
    ): void {
        $previousStatus = $order->status;
        if ($previousStatus === $targetStatus) {
            return;
        }

        $order->status = $targetStatus;
        $order->save();
        $history = OrderStatusHistory::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'order_id' => $order->id,
            'actor_id' => $actor->id,
            'from_status' => $previousStatus->value,
            'to_status' => $targetStatus->value,
            'source' => 'workflow',
            'metadata' => $metadata,
            'created_at' => now(),
        ]);

        AuditLog::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'user_id' => $actor->id,
            'action' => 'order.status_updated',
            'entity_type' => Order::class,
            'entity_id' => $order->id,
            'metadata' => [
                'from' => $previousStatus->value,
                'to' => $targetStatus->value,
                'order_number' => $order->order_number,
                ...$metadata,
            ],
            'ip_address' => request()->ip(),
            'created_at' => now(),
        ]);

        $eventType = match ($targetStatus) {
            OrderStatus::Confirmed => RealtimeEventType::OrderConfirmed,
            OrderStatus::Rejected => RealtimeEventType::OrderRejected,
            OrderStatus::Cancelled => RealtimeEventType::OrderCancelled,
            OrderStatus::Completed => RealtimeEventType::OrderCompleted,
            default => null,
        };
        if ($eventType !== null) {
            $this->outbox->record(
                $order->restaurant,
                $eventType,
                $eventType->value.':order_status_history:'.$history->id,
                'order',
                $order->id,
            );
        }
    }

    public function hasUnsettledOrders(RestaurantTable $table): bool
    {
        if (RefundRequest::query()
            ->where('restaurant_id', $table->restaurant_id)
            ->where('restaurant_table_id', $table->id)
            ->whereIn('status', ['pending', 'approved'])
            ->exists()) {
            return true;
        }

        if (TableBill::query()
            ->where('restaurant_id', $table->restaurant_id)
            ->where('restaurant_table_id', $table->id)
            ->where('status', 'open')
            ->exists()) {
            return true;
        }

        return Order::query()
            ->where('restaurant_id', $table->restaurant_id)
            ->where('restaurant_table_id', $table->id)
            ->where(function ($query): void {
                $query->whereNotIn('status', [
                    OrderStatus::Completed->value,
                    OrderStatus::Rejected->value,
                    OrderStatus::Cancelled->value,
                ])->orWhere(function ($completed): void {
                    $completed->where('status', OrderStatus::Completed->value)
                        ->whereNotIn('payment_status', [
                            OrderPaymentStatus::Paid->value,
                            OrderPaymentStatus::Refunded->value,
                            OrderPaymentStatus::PartiallyRefunded->value,
                        ]);
                });
            })
            ->exists();
    }

    private function servingStatus(int $servedQuantity, int $quantity): string
    {
        if ($servedQuantity === 0) {
            return 'pending';
        }

        return $servedQuantity >= $quantity ? 'served' : 'partially_served';
    }

    private function transitionLegacyKitchenTasks(
        Order $order,
        KitchenTaskStatus $targetStatus,
        User $actor,
    ): void {
        $tasks = KitchenTask::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->where('status', '!=', KitchenTaskStatus::Cancelled->value)
            ->lockForUpdate()
            ->get();

        foreach ($tasks as $task) {
            $intermediateStatuses = $targetStatus === KitchenTaskStatus::Ready
                && $task->status === KitchenTaskStatus::Pending
                ? [KitchenTaskStatus::Preparing, KitchenTaskStatus::Ready]
                : [$targetStatus];

            foreach ($intermediateStatuses as $nextStatus) {
                if ($task->status === $nextStatus) {
                    continue;
                }

                if (! $task->status->canTransitionTo($nextStatus)) {
                    continue;
                }

                $previousStatus = $task->status;
                $task->status = $nextStatus;
                $task->save();
                $history = OrderItemStatusHistory::query()->create([
                    'restaurant_id' => $order->restaurant_id,
                    'order_id' => $order->id,
                    'order_item_id' => $task->order_item_id,
                    'kitchen_task_id' => $task->id,
                    'actor_id' => $actor->id,
                    'workflow' => 'preparation',
                    'from_status' => $previousStatus->value,
                    'to_status' => $nextStatus->value,
                    'source' => 'legacy_adapter',
                    'created_at' => now(),
                ]);
                $this->outbox->record(
                    $order->restaurant,
                    RealtimeEventType::KitchenTaskUpdated,
                    'kitchen.task.updated:order_item_status_history:'.$history->id,
                    'order',
                    $order->id,
                );
            }
        }
    }

    private function allKitchenTasksReady(Order $order): bool
    {
        $tasks = KitchenTask::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->where('status', '!=', KitchenTaskStatus::Cancelled->value)
            ->get();

        return $tasks->isNotEmpty() && $tasks->every(
            fn (KitchenTask $task): bool => $task->status === KitchenTaskStatus::Ready,
        );
    }

    private function serveAllItems(Order $order, User $actor): void
    {
        $items = OrderItem::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->whereDoesntHave('exception')
            ->lockForUpdate()
            ->get();

        foreach ($items as $item) {
            $remaining = $item->quantity - $item->served_quantity;
            if ($remaining <= 0) {
                continue;
            }

            $previousQuantity = $item->served_quantity;
            $item->served_quantity = $item->quantity;
            $item->save();
            $history = OrderItemStatusHistory::query()->create([
                'restaurant_id' => $order->restaurant_id,
                'order_id' => $order->id,
                'order_item_id' => $item->id,
                'actor_id' => $actor->id,
                'workflow' => 'serving',
                'from_status' => $this->servingStatus($previousQuantity, $item->quantity),
                'to_status' => 'served',
                'quantity' => $remaining,
                'source' => 'legacy_adapter',
                'created_at' => now(),
            ]);
            $this->outbox->record(
                $order->restaurant,
                RealtimeEventType::OrderItemServed,
                'order.item.served:order_item_status_history:'.$history->id,
                'order',
                $order->id,
            );
        }
    }

    private function complete(Order $order, User $actor): Order|false
    {
        return DB::transaction(function () use ($order, $actor): Order|false {
            $observedOrder = Order::query()
                ->where('restaurant_id', $order->restaurant_id)
                ->whereKey($order->id)
                ->firstOrFail();
            if ($observedOrder->restaurant_table_id !== null) {
                RestaurantTable::query()
                    ->where('restaurant_id', $observedOrder->restaurant_id)
                    ->whereKey($observedOrder->restaurant_table_id)
                    ->lockForUpdate()
                    ->firstOrFail();
            }

            $membershipLocator = TableBillOrder::query()
                ->where('restaurant_id', $observedOrder->restaurant_id)
                ->where('order_id', $observedOrder->id)
                ->first();
            $bill = null;
            $membership = null;
            if ($membershipLocator !== null) {
                $bill = TableBill::query()
                    ->where('restaurant_id', $observedOrder->restaurant_id)
                    ->whereKey($membershipLocator->table_bill_id)
                    ->lockForUpdate()
                    ->firstOrFail();
                $membership = TableBillOrder::query()
                    ->where('restaurant_id', $observedOrder->restaurant_id)
                    ->where('table_bill_id', $bill->id)
                    ->where('order_id', $observedOrder->id)
                    ->lockForUpdate()
                    ->firstOrFail();
            }

            $lockedOrder = $this->lockedOrder($order);
            if (
                ! $lockedOrder->status->canTransitionTo(OrderStatus::Completed)
                || ! $this->canComplete($lockedOrder, $bill, $membership)
            ) {
                return false;
            }

            $this->changeOrderStatus($lockedOrder, OrderStatus::Completed, $actor);
            $lockedOrder->completed_at = now();
            $lockedOrder->save();
            $this->receipts->issueForCompletion($lockedOrder, $membership);

            return $lockedOrder->fresh(['table', 'items.kitchenTasks']);
        }, 3);
    }

    private function canComplete(
        Order $order,
        ?TableBill $bill,
        ?TableBillOrder $membership,
    ): bool {
        if (
            $order->status !== OrderStatus::Served
            || $order->kitchen_status !== KitchenAcceptanceStatus::Accepted
            || $order->payment_status !== OrderPaymentStatus::Paid
            || ($order->fulfillment_type === FulfillmentType::DineIn && $membership === null)
        ) {
            return false;
        }

        $items = OrderItem::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->whereDoesntHave('exception')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();
        if ($items->isEmpty() || $items->contains(
            fn (OrderItem $item): bool => $item->served_quantity < $item->quantity,
        )) {
            return false;
        }

        $tasks = KitchenTask::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->whereHas('orderItem', static fn ($query) => $query->whereDoesntHave('exception'))
            ->orderBy('id')
            ->lockForUpdate()
            ->get();
        if (
            $tasks->isEmpty()
            || $tasks->contains(fn (KitchenTask $task): bool => $task->status !== KitchenTaskStatus::Ready)
        ) {
            return false;
        }

        foreach ($items as $item) {
            if ($tasks->where('order_item_id', $item->id)->isEmpty()) {
                return false;
            }
        }

        if (RefundRequest::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('order_id', $order->id)
            ->whereIn('status', ['pending', 'approved'])
            ->lockForUpdate()
            ->exists()) {
            return false;
        }

        if ($membership === null) {
            return $bill === null;
        }
        if ($bill === null || $bill->status !== 'settled') {
            return false;
        }

        $this->balances->loadBillSummaries(new Collection([$bill]));

        return $this->balances->orderSummary($membership)['due_amount'] === '0.00'
            && $bill->getAttribute('financial_summary')['due_amount'] === '0.00';
    }
}
