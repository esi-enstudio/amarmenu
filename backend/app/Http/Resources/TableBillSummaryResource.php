<?php

namespace App\Http\Resources;

use App\Models\TableBill;
use App\Support\DecimalAmount;
use App\Support\Orders\PaymentLedgerBalance;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TableBillSummaryResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var TableBill $bill */
        $bill = $this->resource;
        $summary = $bill->getAttribute('financial_summary');
        if (! is_array($summary)) {
            app(PaymentLedgerBalance::class)->loadBillSummaries(new Collection([$bill]));
            $summary = $bill->getAttribute('financial_summary');
        }

        $total = $this->sum($bill, 'total');

        return [
            'id' => $bill->id,
            'restaurant_id' => $bill->restaurant_id,
            'restaurant_table_id' => $bill->restaurant_table_id,
            'table' => $bill->table === null
                ? null
                : (new RestaurantTableResource($bill->table))->resolve($request),
            'currency' => $bill->currency,
            'status' => $summary['status'],
            'orders_count' => $bill->orders_count,
            'subtotal' => $this->sum($bill, 'subtotal'),
            'discount_amount' => $this->sum($bill, 'discount_amount'),
            'tax_amount' => $this->sum($bill, 'tax_amount'),
            'service_charge_amount' => $this->sum($bill, 'service_charge_amount'),
            'total' => $total,
            'paid_amount' => $summary['paid_amount'],
            'due_amount' => $summary['due_amount'],
            'created_at' => $bill->created_at?->toISOString(),
            'updated_at' => $bill->updated_at?->toISOString(),
        ];
    }

    private function sum(TableBill $bill, string $attribute): string
    {
        return DecimalAmount::sum(
            $bill->orders
                ->pluck($attribute)
                ->map(static fn ($amount): string => (string) ($amount ?? '0.00')),
        );
    }
}
