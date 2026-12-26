<?php

namespace App\Support\Orders;

use App\Models\Order;
use App\Models\OrderReceipt;
use App\Models\PaymentAllocation;
use App\Models\Restaurant;
use App\Models\SaleRecognition;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Support\DecimalAmount;
use Illuminate\Database\Eloquent\Collection;

class OrderReceiptService
{
    public function __construct(private readonly PaymentLedgerBalance $balances) {}

    public function issueForCompletion(Order $order, ?TableBillOrder $membership): OrderReceipt
    {
        $restaurant = Restaurant::query()
            ->whereKey($order->restaurant_id)
            ->firstOrFail();
        $table = $order->table()->first();
        $financials = [
            'subtotal' => (string) ($membership?->subtotal ?? $order->subtotal),
            'discount_amount' => (string) ($membership?->discount_amount ?? $order->discount_amount),
            'tax_amount' => (string) ($membership?->tax_amount ?? $order->tax_amount),
            'service_charge_amount' => (string) ($membership?->service_charge_amount ?? $order->service_charge_amount),
            'total' => (string) ($membership?->total ?? $order->total),
        ];
        $allocations = $membership === null
            ? collect()
            : PaymentAllocation::query()
                ->where('table_bill_order_id', $membership->id)
                ->with('payment')
                ->orderBy('created_at')
                ->orderBy('id')
                ->get();
        $issuedAt = $order->completed_at ?? now();
        $snapshot = [
            'restaurant_name' => $restaurant->name,
            'order_number' => $order->order_number,
            'table_name' => $table?->name,
            'currency' => $order->currency,
            ...$financials,
            'items' => $order->items()
                ->whereDoesntHave('exception')
                ->orderBy('id')
                ->get()
                ->map(static fn ($item): array => [
                    'product_name' => $item->product_name,
                    'quantity' => $item->quantity,
                    'served_quantity' => $item->served_quantity,
                    'unit_price' => (string) $item->unit_price,
                    'line_total' => (string) $item->line_total,
                    'special_instructions' => $item->special_instructions,
                ])
                ->all(),
            'payments' => $allocations
                ->map(static fn (PaymentAllocation $allocation): array => [
                    'method' => $allocation->payment->method,
                    'amount' => (string) $allocation->amount,
                    'paid_at' => $allocation->created_at?->toISOString(),
                ])
                ->all(),
            'issued_at' => $issuedAt->toISOString(),
        ];
        $receipt = OrderReceipt::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'order_id' => $order->id,
            'table_bill_order_id' => $membership?->id,
            'table_bill_id' => $membership?->table_bill_id,
            'restaurant_table_id' => $membership?->restaurant_table_id,
            'currency' => $order->currency,
            'receipt_number' => 'RCP-'.$order->order_number,
            'snapshot' => $snapshot,
            'issued_at' => $issuedAt,
            'created_at' => $issuedAt,
        ]);

        SaleRecognition::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'order_id' => $order->id,
            'order_receipt_id' => $receipt->id,
            'table_bill_order_id' => $membership?->id,
            'table_bill_id' => $membership?->table_bill_id,
            'restaurant_table_id' => $membership?->restaurant_table_id,
            'currency' => $order->currency,
            'subtotal' => $financials['subtotal'],
            'discount_amount' => $financials['discount_amount'],
            'tax_amount' => $financials['tax_amount'],
            'service_charge_amount' => $financials['service_charge_amount'],
            'gross_amount' => $financials['total'],
            'source_reference' => 'order_completed:'.$order->id,
            'recognized_at' => $issuedAt,
        ]);

        return $receipt;
    }

    /**
     * @return array{
     *     receipt_number:string,
     *     restaurant_name:string,
     *     table_name:?string,
     *     currency:string,
     *     subtotal:string,
     *     discount_amount:string,
     *     tax_amount:string,
     *     service_charge_amount:string,
     *     total:string,
     *     orders:list<array<string,mixed>>,
     *     issued_at:string
     * }|null
     */
    public function billReceipt(TableBill $bill): ?array
    {
        $bill = TableBill::query()
            ->where('restaurant_id', $bill->restaurant_id)
            ->whereKey($bill->id)
            ->with('orders.receipt')
            ->firstOrFail();
        if ($bill->status !== 'settled' || $bill->orders->isEmpty()) {
            return null;
        }

        $this->balances->loadBillSummaries(new Collection([$bill]));
        if ($bill->getAttribute('financial_summary')['due_amount'] !== '0.00') {
            return null;
        }

        $receipts = $bill->orders
            ->map(static fn (TableBillOrder $membership): ?OrderReceipt => $membership->receipt)
            ->filter()
            ->values();
        if ($receipts->count() !== $bill->orders->count()) {
            return null;
        }

        $snapshots = $receipts->map(static fn (OrderReceipt $receipt): array => $receipt->snapshot)->all();
        $sumSnapshotField = static fn (string $field): string => DecimalAmount::sum(
            array_map(static fn (array $snapshot): string => $snapshot[$field], $snapshots),
        );
        $issuedAt = $receipts->max(static fn (OrderReceipt $receipt): int => $receipt->issued_at->getTimestamp());

        return [
            'receipt_number' => 'BILL-'.strtoupper(substr(str_replace('-', '', $bill->id), 0, 12)),
            'restaurant_name' => $snapshots[0]['restaurant_name'],
            'table_name' => $snapshots[0]['table_name'],
            'currency' => $bill->currency,
            'subtotal' => $sumSnapshotField('subtotal'),
            'discount_amount' => $sumSnapshotField('discount_amount'),
            'tax_amount' => $sumSnapshotField('tax_amount'),
            'service_charge_amount' => $sumSnapshotField('service_charge_amount'),
            'total' => $sumSnapshotField('total'),
            'orders' => $snapshots,
            'issued_at' => now()->setTimestamp($issuedAt)->toISOString(),
        ];
    }
}
