<?php

namespace App\Http\Resources;

use App\Models\PaymentAdjustment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentAdjustmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var PaymentAdjustment $adjustment */
        $adjustment = $this->resource;

        return [
            'id' => $adjustment->id,
            'counter_payment_id' => $adjustment->counter_payment_id,
            'payment_allocation_id' => $adjustment->payment_allocation_id,
            'order_id' => $adjustment->order_id,
            'table_bill_id' => $adjustment->table_bill_id,
            'amount' => (string) $adjustment->amount,
            'reason' => $adjustment->reason,
            'recorded_by' => [
                'id' => $adjustment->recorded_by,
                'name' => $adjustment->recorded_by_name,
            ],
            'created_at' => $adjustment->created_at?->toISOString(),
        ];
    }
}
