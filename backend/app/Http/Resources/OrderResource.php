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
            'tracking_token' => $order->tracking_token,
            'restaurant_id' => $order->restaurant_id,
            'status' => $order->status->value,
            'fulfillment_type' => $order->fulfillment_type->value,
            'table' => $order->table === null
                ? null
                : (new RestaurantTableResource($order->table))->resolve($request),
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'note' => $order->note,
            'currency' => $order->currency,
            'subtotal' => $order->subtotal,
            'total' => $order->total,
            'items' => OrderItemResource::collection($order->items)->resolve($request),
            'placed_at' => $order->placed_at?->toISOString(),
        ];
    }
}
