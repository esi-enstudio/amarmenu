<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CartItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'product_id' => $this->resource['product_id'],
            'name' => $this->resource['name'],
            'quantity' => $this->resource['quantity'],
            'unit_price' => $this->resource['unit_price'],
            'line_total' => $this->resource['line_total'],
        ];
    }
}
