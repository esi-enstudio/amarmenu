<?php

namespace Database\Factories;

use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TableBill>
 */
class TableBillFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'restaurant_id' => Restaurant::factory(),
            'restaurant_table_id' => null,
            'currency' => 'BDT',
            'status' => 'open',
            'created_by' => User::factory(),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (TableBill $bill): void {
            if ($bill->restaurant_table_id === null) {
                $table = RestaurantTable::factory()->for($bill->restaurant)->create();
                $bill->restaurant_table_id = $table->id;
                $bill->currency = $bill->restaurant->currency;
            }
        });
    }

    public function forTable(RestaurantTable $table): static
    {
        return $this->state([
            'restaurant_id' => $table->restaurant_id,
            'restaurant_table_id' => $table->id,
            'currency' => $table->restaurant->currency,
        ]);
    }
}
