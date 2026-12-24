<?php

namespace App\Http\Resources;

use App\Models\CounterPayment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CounterPaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var CounterPayment $payment */
        $payment = $this->resource;

        return [
            'id' => $payment->id,
            'table_bill_id' => $payment->table_bill_id,
            'restaurant_table_id' => $payment->restaurant_table_id,
            'currency' => $payment->currency,
            'method' => $payment->method,
            'amount' => (string) $payment->amount,
            'reference' => $payment->reference,
            'notes' => $payment->notes,
            'recorded_by' => $payment->recorder === null ? null : [
                'id' => $payment->recorder->id,
                'name' => $payment->recorded_by_name,
            ],
            'allocations' => PaymentAllocationResource::collection($payment->allocations)->resolve($request),
            'bill' => $payment->bill === null
                ? null
                : (new TableBillSummaryResource($payment->bill))->resolve($request),
            'created_at' => $payment->created_at?->toISOString(),
        ];
    }
}
