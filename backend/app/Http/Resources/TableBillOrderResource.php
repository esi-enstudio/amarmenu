<?php

namespace App\Http\Resources;

use App\Models\TableBillOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TableBillOrderResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var TableBillOrder $membership */
        $membership = $this->resource;
        $order = $membership->order;

        return [
            'id' => $membership->id,
            'order_id' => $order->id,
            'order_number' => $order->order_number,
            'order_status' => $order->status->value,
            'payment_status' => $order->payment_status->value,
            'subtotal' => $membership->subtotal,
            'discount_amount' => $membership->discount_amount,
            'tax_amount' => $membership->tax_amount,
            'service_charge_amount' => $membership->service_charge_amount,
            'total' => $membership->total,
            'paid_amount' => '0.00',
            'due_amount' => $membership->total,
            'attached_at' => $membership->created_at?->toISOString(),
        ];
    }
}
