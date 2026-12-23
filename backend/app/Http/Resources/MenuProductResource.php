<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MenuProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $images = [];

        if ($this->image_path) {
            $images[] = [
                'id' => null,
                'image_path' => $this->image_path,
                'is_primary' => true,
            ];
        }

        foreach ($this->images as $image) {
            $images[] = [
                'id' => $image->id,
                'image_path' => $image->image_path,
                'is_primary' => false,
            ];
        }

        $ratingAverage = $this->reviews_avg_rating;

        return [
            'id' => $this->id,
            'restaurant_id' => $this->restaurant_id,
            'menu_category_id' => $this->menu_category_id,
            'name' => $this->name,
            'description' => $this->description,
            'price' => (string) $this->price,
            'currency' => $this->currency,
            'image_path' => $this->image_path,
            'images' => $images,
            'is_variable' => (bool) $this->is_variable,
            'variants' => $this->whenLoaded(
                'variants',
                fn ($variants) => MenuProductVariantResource::collection($variants)->resolve($request),
            ),
            'is_available' => (bool) $this->is_available,
            'sort_order' => $this->sort_order,
            'rating_average' => $ratingAverage === null ? null : round((float) $ratingAverage, 1),
            'rating_count' => (int) ($this->reviews_count ?? 0),
            'ordered_quantity' => (int) ($this->ordered_quantity_sum ?? 0),
        ];
    }
}
