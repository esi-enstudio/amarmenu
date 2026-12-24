<?php

namespace App\Http\Resources;

use App\Models\PaymentAllocation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentAllocationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var PaymentAllocation $allocation */
        $allocation = $this->resource;

        return [
            'id' => $allocation->id,
            'counter_payment_id' => $allocation->counter_payment_id,
            'table_bill_order_id' => $allocation->table_bill_order_id,
            'order_id' => $allocation->order_id,
            'table_bill_id' => $allocation->table_bill_id,
            'restaurant_table_id' => $allocation->restaurant_table_id,
            'currency' => $allocation->currency,
            'amount' => (string) $allocation->amount,
        ];
    }
}
