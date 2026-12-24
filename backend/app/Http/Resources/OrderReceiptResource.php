<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderReceiptResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'receipt_number' => $this->receipt_number,
            'order_id' => $this->order_id,
            'order_number' => $this->snapshot['order_number'],
            'table_bill_id' => $this->table_bill_id,
            'currency' => $this->currency,
            'snapshot' => $this->snapshot,
            'issued_at' => $this->issued_at?->toISOString(),
        ];
    }
}
