<?php

namespace App\Http\Resources;

use App\Support\PlanFeatures;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SubscriptionPlanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'price' => $this->price,
            'currency' => $this->currency,
            'billing_period' => $this->billing_period,
            'max_products' => $this->max_products,
            'max_tables' => $this->max_tables,
            'max_staff' => $this->max_staff,
            'max_images_per_product' => $this->max_images_per_product,
            'features' => $this->features ?? [],
            'feature_flags' => PlanFeatures::resolve($this->feature_flags),
            'is_active' => (bool) $this->is_active,
            'sort_order' => (int) $this->sort_order,
            'restaurants_count' => (int) ($this->resource->getAttribute('restaurants_count') ?? 0),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
