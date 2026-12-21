<?php

namespace Database\Factories;

use App\Enums\SubscriptionPaymentStatus;
use App\Models\Restaurant;
use App\Models\SubscriptionPlan;
use Illuminate\Database\Eloquent\Factories\Factory;

class SubscriptionPaymentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'restaurant_id' => Restaurant::factory(),
            'subscription_plan_id' => SubscriptionPlan::factory(),
            'method' => fake()->randomElement(['bkash', 'nagad', 'bank_transfer']),
            'transaction_id' => 'TXN-'.fake()->unique()->numerify('##########'),
            'sender_reference' => fake()->numerify('017########'),
            'amount' => 1500,
            'currency' => 'BDT',
            'status' => SubscriptionPaymentStatus::Pending,
            'notes' => null,
            'review_notes' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
            'rejection_reason' => null,
        ];
    }
}
