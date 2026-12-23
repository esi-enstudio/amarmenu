<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'cart_item_id' => $this->resource['cart_item_id'],
            'product_id' => $this->resource['product_id'],
            'variant_id' => $this->resource['variant_id'],
            'variant_name' => $this->resource['variant_name'],
            'name' => $this->resource['name'],
            'quantity' => $this->resource['quantity'],
            'special_instructions' => $this->resource['special_instructions'],
            'unit_price' => $this->resource['unit_price'],
            'line_total' => $this->resource['line_total'],
        ];
    }
}
