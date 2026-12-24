<?php

namespace App\Http\Resources;

use App\Models\RefundRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RefundRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var RefundRequest $refundRequest */
        $refundRequest = $this->resource;
        $refund = $refundRequest->refund;

        return [
            'id' => $refundRequest->id,
            'payment_allocation_id' => $refundRequest->payment_allocation_id,
            'counter_payment_id' => $refundRequest->counter_payment_id,
            'order_id' => $refundRequest->order_id,
            'table_bill_id' => $refundRequest->table_bill_id,
            'amount' => (string) $refundRequest->amount,
            'reason' => $refundRequest->reason,
            'status' => $refundRequest->status,
            'requested_by' => [
                'id' => $refundRequest->requested_by,
                'name' => $refundRequest->requested_by_name,
            ],
            'reviewed_by' => $refundRequest->reviewed_by === null ? null : [
                'id' => $refundRequest->reviewed_by,
                'name' => $refundRequest->reviewed_by_name,
            ],
            'decision_reason' => $refundRequest->decision_reason,
            'refund' => $refund === null ? null : [
                'id' => $refund->id,
                'payment_allocation_id' => $refund->payment_allocation_id,
                'counter_payment_id' => $refund->counter_payment_id,
                'order_id' => $refund->order_id,
                'table_bill_id' => $refund->table_bill_id,
                'amount' => (string) $refund->amount,
                'approved_by' => [
                    'id' => $refund->approved_by,
                    'name' => $refund->approved_by_name,
                ],
                'recorded_by' => [
                    'id' => $refund->recorded_by,
                    'name' => $refund->recorded_by_name,
                ],
                'created_at' => $refund->created_at?->toISOString(),
            ],
            'created_at' => $refundRequest->created_at?->toISOString(),
            'reviewed_at' => $refundRequest->reviewed_at?->toISOString(),
        ];
    }
}
