<?php

namespace App\Support\Orders;

use App\Enums\RealtimeEventType;
use App\Models\AuditLog;
use App\Models\CounterPayment;
use App\Models\FinancialLedgerEntry;
use App\Models\Order;
use App\Models\PaymentAdjustment;
use App\Models\PaymentAllocation;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Support\DecimalAmount;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class CounterPaymentService
{
    public function __construct(
        private readonly PaymentLedgerBalance $balances,
        private readonly RealtimeOutboxWriter $outbox,
    ) {}

    /**
     * @param  array{
     *     method:string,
     *     amount:string,
     *     allocations:list<array{order_id:string,amount:string}>,
     *     reference?:string|null,
     *     notes?:string|null
     * }  $data
     */
    public function record(
        Restaurant $restaurant,
        TableBill $bill,
        array $data,
        User $actor,
        string $idempotencyKey,
    ): CounterPayment {
        try {
            return DB::transaction(function () use ($restaurant, $bill, $data, $actor, $idempotencyKey): CounterPayment {
                $lockedBill = TableBill::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->whereKey($bill->id)
                    ->lockForUpdate()
                    ->firstOrFail();
                $normalized = $this->normalizePayment($data);
                $requestHash = hash('sha256', json_encode($normalized, JSON_THROW_ON_ERROR));

                $existing = CounterPayment::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('table_bill_id', $lockedBill->id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->with(['recorder', 'allocations.order', 'allocations.billOrder'])
                    ->first();
                if ($existing !== null) {
                    if (! hash_equals($existing->request_hash, $requestHash)) {
                        throw new TableBillConflictException('The idempotency key was already used for another payment.');
                    }

                    return $existing;
                }

                if ($lockedBill->status !== 'open') {
                    throw new TableBillConflictException('Only open bills can receive payments.');
                }

                $allocationRows = $this->lockedBillOrders($lockedBill, $normalized['allocations']);
                $amountMinor = DecimalAmount::minorUnits($normalized['amount']);
                $allocationTotal = array_reduce(
                    $normalized['allocations'],
                    static fn (int $sum, array $allocation): int => DecimalAmount::add(
                        $sum,
                        DecimalAmount::minorUnits($allocation['amount']),
                    ),
                    0,
                );
                if ($amountMinor <= 0 || $amountMinor !== $allocationTotal) {
                    throw ValidationException::withMessages([
                        'amount' => 'The payment amount must equal the sum of its order allocations.',
                    ]);
                }

                $billTotals = $this->balances->totalsForBill($lockedBill->id);
                $billTotal = DecimalAmount::minorUnits(DecimalAmount::sum(
                    $lockedBill->orders()
                        ->orderBy('id')
                        ->get(['total'])
                        ->pluck('total')
                        ->map(static fn ($amount): string => (string) $amount),
                ));
                $billPaid = max(0, $billTotals['collections'] - $billTotals['reversals']);
                if ($amountMinor > max(0, $billTotal - $billPaid)) {
                    throw ValidationException::withMessages([
                        'amount' => 'The payment exceeds the bill outstanding balance.',
                    ]);
                }

                foreach ($normalized['allocations'] as $allocation) {
                    $order = $allocationRows[$allocation['order_id']]->order;
                    $orderTotals = $this->balances->totalsForOrder($lockedBill->id, $order->id);
                    $orderTotal = DecimalAmount::minorUnits((string) $allocationRows[$allocation['order_id']]->total);
                    $orderPaid = max(0, $orderTotals['collections'] - $orderTotals['reversals']);
                    if (DecimalAmount::minorUnits($allocation['amount']) > max(0, $orderTotal - $orderPaid)) {
                        throw ValidationException::withMessages([
                            'allocations' => 'An order allocation exceeds that order’s outstanding balance.',
                        ]);
                    }
                }

                $payment = CounterPayment::query()->create([
                    'restaurant_id' => $restaurant->id,
                    'table_bill_id' => $lockedBill->id,
                    'restaurant_table_id' => $lockedBill->restaurant_table_id,
                    'currency' => $lockedBill->currency,
                    'method' => $normalized['method'],
                    'amount' => $normalized['amount'],
                    'idempotency_key' => $idempotencyKey,
                    'request_hash' => $requestHash,
                    'recorded_by' => $actor->id,
                    'recorded_by_name' => $actor->name,
                    'reference' => $normalized['reference'],
                    'notes' => $normalized['notes'],
                ]);

                foreach ($normalized['allocations'] as $allocationData) {
                    $membership = $allocationRows[$allocationData['order_id']];
                    $allocation = PaymentAllocation::query()->create([
                        'counter_payment_id' => $payment->id,
                        'table_bill_order_id' => $membership->id,
                        'order_id' => $membership->order_id,
                        'restaurant_id' => $lockedBill->restaurant_id,
                        'table_bill_id' => $lockedBill->id,
                        'restaurant_table_id' => $lockedBill->restaurant_table_id,
                        'currency' => $lockedBill->currency,
                        'amount' => $allocationData['amount'],
                    ]);

                    $this->createLedgerEntry(
                        $lockedBill,
                        $membership->order_id,
                        'counter_collection',
                        'credit',
                        $allocationData['amount'],
                        'payment_allocation',
                        $allocation->id,
                        $allocation->id,
                        null,
                        null,
                    );
                    $this->balances->refreshOrder($lockedBill, $membership->order);
                }

                $this->balances->refreshBill($lockedBill);
                $this->audit($lockedBill, $actor, 'counter_payment.recorded', $payment->id, [
                    'payment_id' => $payment->id,
                    'amount' => $normalized['amount'],
                    'method' => $normalized['method'],
                ]);
                $this->outbox->record(
                    $restaurant,
                    RealtimeEventType::BillPaymentRecorded,
                    'bill.payment.recorded:counter_payment:'.$payment->id,
                    'table_bill',
                    $lockedBill->id,
                );

                return $payment->load(['recorder', 'allocations.order', 'allocations.billOrder']);
            }, 3);
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages([
                'amount' => 'The payment amount exceeds the supported decimal range.',
            ]);
        }
    }

    /**
     * @param  array{payment_allocation_id:string,amount:string,reason:string}  $data
     */
    public function recordAdjustment(
        Restaurant $restaurant,
        TableBill $bill,
        CounterPayment $payment,
        array $data,
        User $actor,
        string $idempotencyKey,
    ): PaymentAdjustment {
        try {
            return DB::transaction(function () use ($restaurant, $bill, $payment, $data, $actor, $idempotencyKey): PaymentAdjustment {
                RestaurantTable::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->whereKey($bill->restaurant_table_id)
                    ->lockForUpdate()
                    ->firstOrFail();
                $lockedBill = TableBill::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->whereKey($bill->id)
                    ->lockForUpdate()
                    ->firstOrFail();
                $lockedPayment = CounterPayment::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('table_bill_id', $lockedBill->id)
                    ->whereKey($payment->id)
                    ->firstOrFail();
                $allocation = PaymentAllocation::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('table_bill_id', $lockedBill->id)
                    ->where('counter_payment_id', $lockedPayment->id)
                    ->whereKey($data['payment_allocation_id'])
                    ->lockForUpdate()
                    ->with(['refunds', 'adjustments', 'refundRequests'])
                    ->firstOrFail();
                $normalizedAmount = DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits($data['amount']));
                $requestHash = hash('sha256', json_encode([
                    'allocation_id' => $allocation->id,
                    'amount' => $normalizedAmount,
                    'reason' => trim($data['reason']),
                ], JSON_THROW_ON_ERROR));
                $existing = PaymentAdjustment::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('table_bill_id', $lockedBill->id)
                    ->where('idempotency_key', $idempotencyKey)
                    ->first();
                if ($existing !== null) {
                    if (! hash_equals($existing->request_hash, $requestHash)) {
                        throw new TableBillConflictException('The idempotency key was already used for another adjustment.');
                    }

                    return $existing;
                }

                $allocated = DecimalAmount::minorUnits((string) $allocation->amount);
                $unavailable = $this->sumAmounts($allocation->refunds->pluck('amount'));
                $unavailable = DecimalAmount::add(
                    $unavailable,
                    $this->sumAmounts($allocation->adjustments->pluck('amount')),
                );
                $unavailable = DecimalAmount::add(
                    $unavailable,
                    $this->sumAmounts(
                        $allocation->refundRequests
                            ->whereIn('status', ['pending', 'approved'])
                            ->pluck('amount'),
                    ),
                );
                if (
                    DecimalAmount::minorUnits($normalizedAmount) <= 0
                    || DecimalAmount::minorUnits($normalizedAmount) > max(0, $allocated - $unavailable)
                ) {
                    throw ValidationException::withMessages([
                        'amount' => 'The adjustment exceeds the unreversed, unrefunded allocation.',
                    ]);
                }

                $adjustment = PaymentAdjustment::query()->create([
                    'payment_allocation_id' => $allocation->id,
                    'counter_payment_id' => $lockedPayment->id,
                    'restaurant_id' => $lockedBill->restaurant_id,
                    'table_bill_id' => $lockedBill->id,
                    'restaurant_table_id' => $lockedBill->restaurant_table_id,
                    'order_id' => $allocation->order_id,
                    'currency' => $lockedBill->currency,
                    'adjustment_type' => 'reversal',
                    'amount' => $normalizedAmount,
                    'idempotency_key' => $idempotencyKey,
                    'request_hash' => $requestHash,
                    'recorded_by' => $actor->id,
                    'recorded_by_name' => $actor->name,
                    'reason' => trim($data['reason']),
                ]);
                $this->createLedgerEntry(
                    $lockedBill,
                    $allocation->order_id,
                    'payment_reversal',
                    'debit',
                    $normalizedAmount,
                    'payment_adjustment',
                    $adjustment->id,
                    null,
                    null,
                    $adjustment->id,
                );
                $order = Order::query()->whereKey($allocation->order_id)->firstOrFail();
                $this->balances->refreshOrder($lockedBill, $order);
                $this->balances->refreshBill($lockedBill);
                $this->audit($lockedBill, $actor, 'counter_payment.adjusted', $adjustment->id, [
                    'payment_id' => $lockedPayment->id,
                    'allocation_id' => $allocation->id,
                    'amount' => $normalizedAmount,
                ]);
                $this->outbox->record(
                    $restaurant,
                    RealtimeEventType::BillPaymentAdjusted,
                    'bill.payment.adjusted:payment_adjustment:'.$adjustment->id,
                    'table_bill',
                    $lockedBill->id,
                );

                return $adjustment->load(['allocation', 'recorder']);
            }, 3);
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages([
                'amount' => 'The adjustment amount exceeds the supported decimal range.',
            ]);
        }
    }

    /**
     * @param  array{
     *     method:string,
     *     amount:string,
     *     allocations:list<array{order_id:string,amount:string}>,
     *     reference?:string|null,
     *     notes?:string|null
     * }  $data
     * @return array{
     *     method:string,
     *     amount:string,
     *     allocations:list<array{order_id:string,amount:string}>,
     *     reference:?string,
     *     notes:?string
     * }
     */
    private function normalizePayment(array $data): array
    {
        $allocations = array_map(
            static fn (array $allocation): array => [
                'order_id' => $allocation['order_id'],
                'amount' => DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits($allocation['amount'])),
            ],
            $data['allocations'],
        );
        usort($allocations, static fn (array $left, array $right): int => strcmp($left['order_id'], $right['order_id']));

        return [
            'method' => $data['method'],
            'amount' => DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits($data['amount'])),
            'allocations' => $allocations,
            'reference' => $data['reference'] ?? null,
            'notes' => $data['notes'] ?? null,
        ];
    }

    /**
     * @param  list<array{order_id:string,amount:string}>  $allocations
     * @return array<string, TableBillOrder>
     */
    private function lockedBillOrders(TableBill $bill, array $allocations): array
    {
        $orderIds = array_column($allocations, 'order_id');
        sort($orderIds, SORT_STRING);
        $memberships = $bill->orders()
            ->whereIn('order_id', $orderIds)
            ->orderBy('order_id')
            ->lockForUpdate()
            ->with('order')
            ->get()
            ->keyBy('order_id');
        if ($memberships->count() !== count($orderIds)) {
            throw ValidationException::withMessages([
                'allocations' => 'Every payment allocation must reference an order on this bill.',
            ]);
        }

        return $memberships->all();
    }

    private function createLedgerEntry(
        TableBill $bill,
        string $orderId,
        string $purpose,
        string $direction,
        string $amount,
        string $sourceType,
        string $sourceId,
        ?string $allocationId,
        ?string $refundId,
        ?string $adjustmentId,
    ): void {
        FinancialLedgerEntry::query()->create([
            'restaurant_id' => $bill->restaurant_id,
            'table_bill_id' => $bill->id,
            'restaurant_table_id' => $bill->restaurant_table_id,
            'order_id' => $orderId,
            'currency' => $bill->currency,
            'purpose' => $purpose,
            'direction' => $direction,
            'amount' => $amount,
            'source_type' => $sourceType,
            'source_id' => $sourceId,
            'source_reference' => $sourceType.':'.$sourceId,
            'payment_allocation_id' => $allocationId,
            'payment_refund_id' => $refundId,
            'payment_adjustment_id' => $adjustmentId,
            'created_at' => now(),
        ]);
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    private function audit(TableBill $bill, User $actor, string $action, string $entityId, array $metadata): void
    {
        AuditLog::query()->create([
            'restaurant_id' => $bill->restaurant_id,
            'user_id' => $actor->id,
            'action' => $action,
            'entity_type' => CounterPayment::class,
            'entity_id' => $entityId,
            'metadata' => $metadata,
            'ip_address' => request()->ip(),
            'created_at' => now(),
        ]);
    }

    /**
     * @param  iterable<mixed>  $amounts
     */
    private function sumAmounts(iterable $amounts): int
    {
        $total = 0;
        foreach ($amounts as $amount) {
            $total = DecimalAmount::add($total, DecimalAmount::minorUnits((string) $amount));
        }

        return $total;
    }
}
