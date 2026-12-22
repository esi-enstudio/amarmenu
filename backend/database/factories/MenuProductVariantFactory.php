<?php

namespace Database\Factories;

use App\Models\MenuProduct;
use App\Models\MenuProductVariant;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MenuProductVariant>
 */
class MenuProductVariantFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'menu_product_id' => MenuProduct::factory(),
            'name' => fake()->randomElement(['Small', 'Medium', 'Large']),
            'price' => fake()->randomFloat(2, 100, 1000),
            'sort_order' => 0,
        ];
    }
}
