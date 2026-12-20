<?php

namespace Database\Factories;

use App\Enums\FulfillmentType;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\OrderNumber;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Order>
 */
class OrderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'restaurant_id' => Restaurant::factory(),
            'restaurant_table_id' => null,
            'order_number' => OrderNumber::generate(),
            'tracking_token' => Str::random(64),
            'fulfillment_type' => FulfillmentType::Takeaway,
            'status' => OrderStatus::Placed,
            'customer_name' => fake()->name(),
            'customer_phone' => fake()->numerify('01#########'),
            'note' => null,
            'currency' => 'BDT',
            'subtotal' => '0.00',
            'total' => '0.00',
            'placed_at' => now(),
        ];
    }
}
