<?php

namespace App\Http\Resources;

use App\Models\Cart;
use App\Support\CartPricing;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var Cart $cart */
        $cart = $this->resource;
        $summary = CartPricing::summarize($cart);

        return [
            'id' => $cart->id,
            'restaurant_id' => $cart->restaurant_id,
            'fulfillment_type' => $cart->fulfillment_type->value,
            'table' => $cart->table === null
                ? null
                : (new RestaurantTableResource($cart->table))->resolve($request),
            'items' => CartItemResource::collection($summary['items'])->resolve($request),
            'subtotal' => $summary['subtotal'],
            'total' => $summary['total'],
            'currency' => $summary['currency'],
            'expires_at' => $cart->expires_at?->toISOString(),
        ];
    }
}
