<?php

namespace App\Http\Resources;

use App\Models\TableBill;
use App\Support\DecimalAmount;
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
        $total = $this->amount($bill, 'orders_sum_total');

        return [
            'id' => $bill->id,
            'restaurant_id' => $bill->restaurant_id,
            'restaurant_table_id' => $bill->restaurant_table_id,
            'table' => $bill->table === null
                ? null
                : (new RestaurantTableResource($bill->table))->resolve($request),
            'currency' => $bill->currency,
            'status' => $bill->status,
            'orders_count' => $bill->orders_count,
            'subtotal' => $this->amount($bill, 'orders_sum_subtotal'),
            'discount_amount' => $this->amount($bill, 'orders_sum_discount_amount'),
            'tax_amount' => $this->amount($bill, 'orders_sum_tax_amount'),
            'service_charge_amount' => $this->amount($bill, 'orders_sum_service_charge_amount'),
            'total' => $total,
            'paid_amount' => '0.00',
            'due_amount' => $total,
            'created_at' => $bill->created_at?->toISOString(),
            'updated_at' => $bill->updated_at?->toISOString(),
        ];
    }

    private function amount(TableBill $bill, string $attribute): string
    {
        $amount = $bill->getAttribute($attribute);

        return DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits((string) ($amount ?? '0.00')));
    }
}
