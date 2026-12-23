<?php

namespace Database\Factories;

use App\Models\MenuProduct;
use App\Models\MenuProductReview;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MenuProductReview>
 */
class MenuProductReviewFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'restaurant_id' => fn (array $attributes): string => MenuProduct::query()
                ->withoutGlobalScope('restaurant')
                ->whereKey($attributes['menu_product_id'])
                ->value('restaurant_id'),
            'menu_product_id' => MenuProduct::factory(),
            'reviewer_name' => fake()->name(),
            'rating' => fake()->numberBetween(1, 5),
            'comment' => fake()->sentence(),
        ];
    }
}
