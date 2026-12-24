<?php

namespace App\Support\Orders;

use App\Enums\FulfillmentType;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RealtimeEventType;
use App\Enums\RestaurantTableStatus;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Support\DecimalAmount;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class TableBillService
{
    public function __construct(private readonly RealtimeOutboxWriter $outbox) {}

    /**
     * @param  list<string>  $orderIds
     */
    public function create(Restaurant $restaurant, string $tableId, array $orderIds, User $actor): TableBill
    {
        return DB::transaction(function () use ($restaurant, $tableId, $orderIds, $actor): TableBill {
            $table = RestaurantTable::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($tableId)
                ->lockForUpdate()
                ->firstOrFail();
            $orders = $this->lockedEligibleOrders($restaurant, $table, $orderIds);
            $this->assertTotalWithinRange($orders->pluck('total')->map(static fn ($amount): string => (string) $amount)->all());
            $this->markTablePaymentPending($table, $actor);

            $bill = TableBill::query()->create([
                'restaurant_id' => $restaurant->id,
                'restaurant_table_id' => $table->id,
                'currency' => $restaurant->currency,
                'status' => 'open',
                'created_by' => $actor->id,
            ]);
            $this->attachOrders($bill, $orders);

            $auditLog = AuditLog::query()->create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $actor->id,
                'action' => 'table_bill.created',
                'entity_type' => TableBill::class,
                'entity_id' => $bill->id,
                'metadata' => [
                    'restaurant_table_id' => $table->id,
                    'order_ids' => $orders->pluck('id')->all(),
                ],
                'ip_address' => request()->ip(),
                'created_at' => now(),
            ]);
            $this->outbox->record(
                $restaurant,
                RealtimeEventType::TableBillCreated,
                'table_bill.created:audit_log:'.$auditLog->id,
                'table_bill',
                $bill->id,
            );

            return $this->loadedBill($bill);
        }, 3);
    }

    /**
     * @param  list<string>  $orderIds
     */
    public function append(TableBill $bill, array $orderIds, User $actor): TableBill
    {
        return DB::transaction(function () use ($bill, $orderIds, $actor): TableBill {
            $table = RestaurantTable::query()
                ->where('restaurant_id', $bill->restaurant_id)
                ->whereKey($bill->restaurant_table_id)
                ->lockForUpdate()
                ->firstOrFail();
            $lockedBill = TableBill::query()
                ->where('restaurant_id', $bill->restaurant_id)
                ->whereKey($bill->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedBill->status !== 'open') {
                throw new TableBillConflictException('Only open bills can accept additional orders.');
            }

            $orders = $this->lockedEligibleOrders($lockedBill->restaurant, $table, $orderIds);
            $existingTotals = $lockedBill->orders()
                ->lockForUpdate()
                ->pluck('total')
                ->map(static fn ($amount): string => (string) $amount)
                ->all();
            $newTotals = $orders->pluck('total')->map(static fn ($amount): string => (string) $amount)->all();
            $this->assertTotalWithinRange([...$existingTotals, ...$newTotals]);
            $this->markTablePaymentPending($table, $actor);
            $this->attachOrders($lockedBill, $orders);
            $lockedBill->touch();

            $auditLog = AuditLog::query()->create([
                'restaurant_id' => $lockedBill->restaurant_id,
                'user_id' => $actor->id,
                'action' => 'table_bill.orders_added',
                'entity_type' => TableBill::class,
                'entity_id' => $lockedBill->id,
                'metadata' => ['order_ids' => $orders->pluck('id')->all()],
                'ip_address' => request()->ip(),
                'created_at' => now(),
            ]);
            $this->outbox->record(
                $lockedBill->restaurant,
                RealtimeEventType::TableBillOrdersAdded,
                'table_bill.orders_added:audit_log:'.$auditLog->id,
                'table_bill',
                $lockedBill->id,
            );

            return $this->loadedBill($lockedBill);
        }, 3);
    }

    /**
     * @param  list<string>  $orderIds
     */
    private function lockedEligibleOrders(
        Restaurant $restaurant,
        RestaurantTable $table,
        array $orderIds,
    ): Collection {
        if (count($orderIds) !== count(array_unique($orderIds))) {
            throw ValidationException::withMessages([
                'order_ids' => 'An order may be selected only once.',
            ]);
        }

        $sortedOrderIds = $orderIds;
        sort($sortedOrderIds, SORT_STRING);
        $orders = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereIn('id', $sortedOrderIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        if ($orders->count() !== count($sortedOrderIds)) {
            throw ValidationException::withMessages([
                'order_ids' => 'One or more selected orders are not available for this table.',
            ]);
        }

        if (TableBillOrder::query()->whereIn('order_id', $sortedOrderIds)->exists()) {
            throw new TableBillConflictException('One or more orders already belong to a bill.');
        }

        foreach ($orders as $order) {
            if (
                $order->restaurant_table_id !== $table->id
                || $order->fulfillment_type !== FulfillmentType::DineIn
                || $order->currency !== $restaurant->currency
                || $order->payment_status !== OrderPaymentStatus::Unpaid
                || in_array($order->status, [
                    OrderStatus::Completed,
                    OrderStatus::Rejected,
                    OrderStatus::Cancelled,
                ], true)
            ) {
                throw ValidationException::withMessages([
                    'order_ids' => 'One or more selected orders are not eligible for this bill.',
                ]);
            }
        }

        return $orders;
    }

    /**
     * @param  list<string>  $amounts
     */
    private function assertTotalWithinRange(array $amounts): void
    {
        try {
            DecimalAmount::sum($amounts);
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages([
                'order_ids' => 'The combined bill total exceeds the supported amount.',
            ]);
        }
    }

    private function markTablePaymentPending(RestaurantTable $table, User $actor): void
    {
        $workflow = app(OrderWorkflowService::class);
        $currentStatus = $table->fresh()->status;

        if ($currentStatus === RestaurantTableStatus::PaymentPending) {
            return;
        }

        if (in_array($currentStatus, [RestaurantTableStatus::Available, RestaurantTableStatus::Cleaning], true)) {
            $occupied = $workflow->updateTableStatus($table, RestaurantTableStatus::Occupied, $actor);
            if ($occupied === false) {
                throw new TableBillConflictException('The table cannot move into billing status.');
            }
        }

        if ($workflow->updateTableStatus($table, RestaurantTableStatus::PaymentPending, $actor) === false) {
            throw new TableBillConflictException('The table cannot move into billing status.');
        }
    }

    private function attachOrders(TableBill $bill, Collection $orders): void
    {
        foreach ($orders as $order) {
            TableBillOrder::query()->create([
                'table_bill_id' => $bill->id,
                'order_id' => $order->id,
                'restaurant_id' => $bill->restaurant_id,
                'restaurant_table_id' => $bill->restaurant_table_id,
                'currency' => $bill->currency,
                'subtotal' => $order->subtotal,
                'discount_amount' => $order->discount_amount,
                'tax_amount' => $order->tax_amount,
                'service_charge_amount' => $order->service_charge_amount,
                'total' => $order->total,
            ]);
        }
    }

    private function loadedBill(TableBill $bill): TableBill
    {
        return TableBill::query()
            ->whereKey($bill->id)
            ->with('table')
            ->withCount('orders')
            ->withSum('orders', 'subtotal')
            ->withSum('orders', 'discount_amount')
            ->withSum('orders', 'tax_amount')
            ->withSum('orders', 'service_charge_amount')
            ->withSum('orders', 'total')
            ->firstOrFail();
    }
}
