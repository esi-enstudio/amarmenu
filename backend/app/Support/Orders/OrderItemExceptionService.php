<?php

namespace App\Support\Orders;

use App\Enums\KitchenTaskStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RealtimeEventType;
use App\Models\AuditLog;
use App\Models\KitchenTask;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemException;
use App\Models\OrderItemStatusHistory;
use App\Models\PaymentAllocation;
use App\Models\RestaurantTable;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Support\DecimalAmount;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Support\Facades\DB;

class OrderItemExceptionService
{
    public function __construct(private readonly RealtimeOutboxWriter $outbox) {}

    public function markUnavailable(
        Order $order,
        OrderItem $item,
        User $actor,
        string $reason,
        string $consentMethod,
    ): Order|false {
        return DB::transaction(function () use ($order, $item, $actor, $reason, $consentMethod): Order|false {
            if ($order->restaurant_table_id !== null) {
                RestaurantTable::query()
                    ->where('restaurant_id', $order->restaurant_id)
                    ->whereKey($order->restaurant_table_id)
                    ->lockForUpdate()
                    ->firstOrFail();
            }

            $lockedOrder = Order::query()
                ->where('restaurant_id', $order->restaurant_id)
                ->whereKey($order->id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedItem = OrderItem::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_id', $lockedOrder->id)
                ->whereKey($item->id)
                ->lockForUpdate()
                ->firstOrFail();
            $tasks = KitchenTask::query()
                ->where('restaurant_id', $lockedOrder->restaurant_id)
                ->where('order_id', $lockedOrder->id)
                ->where('order_item_id', $lockedItem->id)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if (
                ! in_array($lockedOrder->status, [OrderStatus::Placed, OrderStatus::Confirmed], true)
                || $lockedOrder->payment_status !== OrderPaymentStatus::Unpaid
                || TableBillOrder::query()
                    ->where('restaurant_id', $lockedOrder->restaurant_id)
                    ->where('order_id', $lockedOrder->id)
                    ->exists()
                || PaymentAllocation::query()
                    ->where('restaurant_id', $lockedOrder->restaurant_id)
                    ->where('order_id', $lockedOrder->id)
                    ->exists()
                || $lockedItem->served_quantity > 0
                || $tasks->contains(
                    static fn (KitchenTask $task): bool => $task->status !== KitchenTaskStatus::Pending,
                )
                || OrderItemException::query()
                    ->where('restaurant_id', $lockedOrder->restaurant_id)
                    ->where('order_id', $lockedOrder->id)
                    ->where('order_item_id', $lockedItem->id)
                    ->exists()
                || OrderItem::query()
                    ->where('restaurant_id', $lockedOrder->restaurant_id)
                    ->where('order_id', $lockedOrder->id)
                    ->whereKeyNot($lockedItem->id)
                    ->whereDoesntHave('exception')
                    ->doesntExist()
                || mb_strlen(trim($reason)) < 3
                || mb_strlen($reason) > 2000
                || ! in_array($consentMethod, ['phone', 'in_person'], true)
            ) {
                return false;
            }

            $removedAmount = DecimalAmount::minorUnits((string) $lockedItem->line_total);
            $subtotalBefore = DecimalAmount::minorUnits((string) $lockedOrder->subtotal);
            $totalBefore = DecimalAmount::minorUnits((string) $lockedOrder->total);
            if ($removedAmount > $subtotalBefore || $removedAmount > $totalBefore) {
                return false;
            }
            $subtotalAfter = DecimalAmount::formatMinorUnits($subtotalBefore - $removedAmount);
            $totalAfter = DecimalAmount::formatMinorUnits($totalBefore - $removedAmount);
            $now = now();

            $exception = OrderItemException::query()->create([
                'restaurant_id' => $lockedOrder->restaurant_id,
                'order_id' => $lockedOrder->id,
                'order_item_id' => $lockedItem->id,
                'actor_id' => $actor->id,
                'reason' => trim($reason),
                'consent_method' => $consentMethod,
                'removed_amount' => DecimalAmount::formatMinorUnits($removedAmount),
                'subtotal_before' => DecimalAmount::formatMinorUnits($subtotalBefore),
                'subtotal_after' => $subtotalAfter,
                'total_before' => DecimalAmount::formatMinorUnits($totalBefore),
                'total_after' => $totalAfter,
                'created_at' => $now,
            ]);

            $lockedOrder->subtotal = $subtotalAfter;
            $lockedOrder->total = $totalAfter;
            $lockedOrder->save();

            OrderItemStatusHistory::query()->create([
                'restaurant_id' => $lockedOrder->restaurant_id,
                'order_id' => $lockedOrder->id,
                'order_item_id' => $lockedItem->id,
                'actor_id' => $actor->id,
                'workflow' => 'exception',
                'from_status' => 'available',
                'to_status' => 'unavailable',
                'source' => 'order_exception',
                'created_at' => $now,
            ]);

            foreach ($tasks as $task) {
                $task->status = KitchenTaskStatus::Cancelled;
                $task->save();
                OrderItemStatusHistory::query()->create([
                    'restaurant_id' => $lockedOrder->restaurant_id,
                    'order_id' => $lockedOrder->id,
                    'order_item_id' => $lockedItem->id,
                    'kitchen_task_id' => $task->id,
                    'actor_id' => $actor->id,
                    'workflow' => 'exception',
                    'from_status' => KitchenTaskStatus::Pending->value,
                    'to_status' => KitchenTaskStatus::Cancelled->value,
                    'source' => 'order_exception',
                    'created_at' => $now,
                ]);
            }

            $this->outbox->record(
                $lockedOrder->restaurant,
                RealtimeEventType::OrderItemUnavailable,
                'order.item.unavailable:order_item_exception:'.$exception->id,
                'order',
                $lockedOrder->id,
            );

            AuditLog::query()->create([
                'restaurant_id' => $lockedOrder->restaurant_id,
                'user_id' => $actor->id,
                'action' => 'order.item_unavailable',
                'entity_type' => OrderItem::class,
                'entity_id' => $lockedItem->id,
                'metadata' => ['exception_id' => $exception->id],
                'ip_address' => request()->ip(),
                'created_at' => $now,
            ]);

            return $lockedOrder->fresh([
                'table',
                'items.kitchenTasks',
                'items.exception',
                'itemExceptions.actor',
            ]);
        }, 3);
    }
}
