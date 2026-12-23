<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class SubscriptionPlanFactory extends Factory
{
    public function definition(): array
    {
        $name = ucwords(fake()->unique()->words(2, true));

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(1, 9999),
            'description' => fake()->sentence(),
            'price' => fake()->randomElement([0, 1500, 2500]),
            'currency' => 'BDT',
            'billing_period' => 'monthly',
            'max_products' => null,
            'max_tables' => null,
            'max_staff' => null,
            'max_images_per_product' => 1,
            'features' => [],
            'feature_flags' => [
                'variable_products' => true,
                'product_gallery' => true,
            ],
            'is_active' => true,
            'sort_order' => 0,
        ];
    }
}
