<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PublicOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'order_number' => $this->order_number,
            'restaurant_slug' => $this->restaurant?->slug,
            'status' => $this->status->value,
            'payment_status' => $this->payment_status->value,
            'fulfillment_type' => $this->fulfillment_type->value,
            'table' => $this->table === null
                ? null
                : (new RestaurantTableResource($this->table))->resolve($request),
            'customer_name' => $this->customer_name,
            'currency' => $this->currency,
            'subtotal' => $this->subtotal,
            'discount_amount' => $this->discount_amount,
            'tax_amount' => $this->tax_amount,
            'service_charge_amount' => $this->service_charge_amount,
            'total' => $this->total,
            'items' => OrderItemResource::collection($this->items)->resolve($request),
            'placed_at' => $this->placed_at?->toISOString(),
        ];
    }
}
