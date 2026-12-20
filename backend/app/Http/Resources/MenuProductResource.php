<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MenuProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'restaurant_id' => $this->restaurant_id,
            'menu_category_id' => $this->menu_category_id,
            'name' => $this->name,
            'description' => $this->description,
            'price' => (string) $this->price,
            'currency' => $this->currency,
            'image_path' => $this->image_path,
            'is_available' => (bool) $this->is_available,
            'sort_order' => $this->sort_order,
        ];
    }
}
