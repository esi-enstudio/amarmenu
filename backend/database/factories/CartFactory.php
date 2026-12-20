<?php

namespace Database\Factories;

use App\Enums\FulfillmentType;
use App\Models\Cart;
use App\Models\Restaurant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Cart>
 */
class CartFactory extends Factory
{
    public function definition(): array
    {
        return [
            'restaurant_id' => Restaurant::factory(),
            'restaurant_table_id' => null,
            'token' => Str::random(64),
            'fulfillment_type' => FulfillmentType::Takeaway,
            'expires_at' => now()->addDays(7),
        ];
    }
}
