<?php

namespace App\Support\Orders;

use App\Enums\OrderPaymentStatus;
use App\Models\Order;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Support\DecimalAmount;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class PaymentLedgerBalance
{
    /**
     * @return array{collections:int, reversals:int, refunds:int}
     */
    public function totalsForBill(string $billId): array
    {
        return $this->totals(
            DB::table('financial_ledger_entries')
                ->where('table_bill_id', $billId)
                ->get(['purpose', 'direction', 'amount']),
        );
    }

    /**
     * @return array{collections:int, reversals:int, refunds:int}
     */
    public function totalsForOrder(string $billId, string $orderId): array
    {
        return $this->totals(
            DB::table('financial_ledger_entries')
                ->where('table_bill_id', $billId)
                ->where('order_id', $orderId)
                ->get(['purpose', 'direction', 'amount']),
        );
    }

    /**
     * @param  Collection<int, TableBill>  $bills
     */
    public function loadBillSummaries(Collection $bills): void
    {
        $bills->loadMissing('orders');
        $billIds = $bills->pluck('id')->all();
        if ($billIds === []) {
            return;
        }

        $entriesByBill = DB::table('financial_ledger_entries')
            ->whereIn('table_bill_id', $billIds)
            ->get(['table_bill_id', 'purpose', 'direction', 'amount'])
            ->groupBy('table_bill_id');

        foreach ($bills as $bill) {
            $totals = $this->totals($entriesByBill->get($bill->id, collect()));
            $total = DecimalAmount::minorUnits(
                DecimalAmount::sum($bill->orders->pluck('total')->map(static fn ($amount): string => (string) $amount)),
            );
            $paid = max(0, $totals['collections'] - $totals['reversals']);
            $due = max(0, $total - $paid);

            $bill->setAttribute('financial_summary', [
                'paid_amount' => DecimalAmount::formatMinorUnits($paid),
                'due_amount' => DecimalAmount::formatMinorUnits($due),
                'status' => $due === 0 ? 'settled' : 'open',
            ]);
            $bill->syncOriginalAttribute('financial_summary');
        }
    }

    public function refreshBill(TableBill $bill): array
    {
        $bill->load('orders');
        $this->loadBillSummaries(new Collection([$bill]));
        $summary = $bill->getAttribute('financial_summary');
        if ($bill->status !== $summary['status']) {
            $bill->forceFill(['status' => $summary['status']])->save();
        }

        return $summary;
    }

    public function refreshOrder(TableBill $bill, Order $order): void
    {
        $totals = $this->totalsForOrder($bill->id, $order->id);
        $collected = max(0, $totals['collections'] - $totals['reversals']);
        $refunded = $totals['refunds'];
        $orderTotal = DecimalAmount::minorUnits(
            (string) TableBillOrder::query()
                ->where('table_bill_id', $bill->id)
                ->where('order_id', $order->id)
                ->firstOrFail()
                ->total,
        );

        $status = match (true) {
            $refunded > 0 && $refunded >= $collected => OrderPaymentStatus::Refunded,
            $refunded > 0 => OrderPaymentStatus::PartiallyRefunded,
            $collected >= $orderTotal => OrderPaymentStatus::Paid,
            $collected > 0 => OrderPaymentStatus::PartiallyPaid,
            default => OrderPaymentStatus::Unpaid,
        };

        if ($order->payment_status !== $status) {
            $order->forceFill(['payment_status' => $status])->save();
        }
    }

    /**
     * @return array{paid_amount:string,due_amount:string}
     */
    public function orderSummary(TableBillOrder $membership): array
    {
        $totals = $this->totalsForOrder($membership->table_bill_id, $membership->order_id);
        $paid = max(0, $totals['collections'] - $totals['reversals']);
        $total = DecimalAmount::minorUnits((string) $membership->total);
        $due = max(0, $total - $paid);

        return [
            'paid_amount' => DecimalAmount::formatMinorUnits($paid),
            'due_amount' => DecimalAmount::formatMinorUnits($due),
        ];
    }

    /**
     * @param  Collection<int, TableBillOrder>  $memberships
     */
    public function loadOrderSummaries(Collection $memberships): void
    {
        if ($memberships->isEmpty()) {
            return;
        }

        $orderIds = $memberships->pluck('order_id')->all();
        $billId = $memberships->first()->table_bill_id;
        $entriesByOrder = DB::table('financial_ledger_entries')
            ->where('table_bill_id', $billId)
            ->whereIn('order_id', $orderIds)
            ->get(['order_id', 'purpose', 'direction', 'amount'])
            ->groupBy('order_id');

        foreach ($memberships as $membership) {
            $totals = $this->totals($entriesByOrder->get($membership->order_id, collect()));
            $paid = max(0, $totals['collections'] - $totals['reversals']);
            $total = DecimalAmount::minorUnits((string) $membership->total);
            $membership->setAttribute('financial_summary', [
                'paid_amount' => DecimalAmount::formatMinorUnits($paid),
                'due_amount' => DecimalAmount::formatMinorUnits(max(0, $total - $paid)),
            ]);
            $membership->syncOriginalAttribute('financial_summary');
        }
    }

    /**
     * @param  iterable<object>  $entries
     * @return array{collections:int, reversals:int, refunds:int}
     */
    private function totals(iterable $entries): array
    {
        $totals = ['collections' => 0, 'reversals' => 0, 'refunds' => 0];

        foreach ($entries as $entry) {
            $key = match ([$entry->purpose, $entry->direction]) {
                ['counter_collection', 'credit'] => 'collections',
                ['payment_reversal', 'debit'] => 'reversals',
                ['counter_refund', 'debit'] => 'refunds',
                default => null,
            };

            if ($key !== null) {
                $totals[$key] = DecimalAmount::add(
                    $totals[$key],
                    DecimalAmount::minorUnits((string) $entry->amount),
                );
            }
        }

        return $totals;
    }
}
