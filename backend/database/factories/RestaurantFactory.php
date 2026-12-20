<?php

namespace Database\Factories;

use App\Enums\RestaurantStatus;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class RestaurantFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->unique()->company();

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(1, 9999),
            'description' => fake()->sentence(),
            'status' => RestaurantStatus::Pending,
            'timezone' => 'Asia/Dhaka',
            'currency' => 'BDT',
        ];
    }

    public function active(): static
    {
        return $this->state(fn () => [
            'status' => RestaurantStatus::Active,
            'approved_at' => now(),
        ]);
    }
}
