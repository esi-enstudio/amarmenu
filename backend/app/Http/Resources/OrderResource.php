<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var Order $order */
        $order = $this->resource;

        return [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'restaurant_id' => $order->restaurant_id,
            'status' => $order->status->value,
            'kitchen_status' => $order->kitchen_status->value,
            'payment_status' => $order->payment_status->value,
            'fulfillment_type' => $order->fulfillment_type->value,
            'table' => $order->table === null
                ? null
                : (new RestaurantTableResource($order->table))->resolve($request),
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'note' => $order->note,
            'currency' => $order->currency,
            'subtotal' => $order->subtotal,
            'discount_amount' => $order->discount_amount,
            'tax_amount' => $order->tax_amount,
            'service_charge_amount' => $order->service_charge_amount,
            'total' => $order->total,
            'items' => OrderItemResource::collection($order->items)->resolve($request),
            'exceptions' => $order->relationLoaded('itemExceptions')
                ? OrderItemExceptionResource::collection($order->itemExceptions)->resolve($request)
                : [],
            'placed_at' => $order->placed_at?->toISOString(),
            'confirmed_at' => $order->confirmed_at?->toISOString(),
        ];
    }
}
