<?php

namespace Database\Factories;

use App\Models\MenuProduct;
use App\Models\MenuProductImage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MenuProductImage>
 */
class MenuProductImageFactory extends Factory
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
            'image_path' => 'restaurants/'.fake()->uuid().'/menu/'.fake()->uuid().'.jpg',
            'sort_order' => 0,
        ];
    }
}
