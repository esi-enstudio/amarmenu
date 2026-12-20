<?php

namespace Tests\Feature\Public;

use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicTableAndQrTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_table_lookup_rejects_inactive_or_unknown_code(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $activeTable = RestaurantTable::factory()->for($restaurant)->create([
            'code' => 'active01',
        ]);
        $inactiveTable = RestaurantTable::factory()->for($restaurant)->create([
            'code' => 'inactv01',
            'is_active' => false,
        ]);
        $suspendedRestaurant = Restaurant::factory()->create([
            'status' => RestaurantStatus::Suspended,
        ]);
        $suspendedTable = RestaurantTable::factory()->for($suspendedRestaurant)->create([
            'code' => 'suspend1',
        ]);

        $this->getJson("/api/v1/public/tables/{$activeTable->code}")
            ->assertOk()
            ->assertJsonPath('data.table.code', $activeTable->code)
            ->assertJsonStructure(['data', 'meta', 'errors']);

        $this->getJson("/api/v1/public/tables/{$inactiveTable->code}")->assertNotFound();
        $this->getJson('/api/v1/public/tables/unknown')->assertNotFound();
        $this->getJson("/api/v1/public/tables/{$suspendedTable->code}")->assertNotFound();
    }

    public function test_qr_endpoint_returns_svg_for_table_code(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $firstTable = RestaurantTable::factory()->for($restaurant)->create([
            'code' => 'first001',
        ]);
        $secondTable = RestaurantTable::factory()->for($restaurant)->create([
            'code' => 'second01',
        ]);

        $firstResponse = $this->get("/api/v1/public/tables/{$firstTable->code}/qr");
        $secondResponse = $this->get("/api/v1/public/tables/{$secondTable->code}/qr");

        $firstResponse
            ->assertOk()
            ->assertHeader('Content-Type', 'image/svg+xml');
        $secondResponse
            ->assertOk()
            ->assertHeader('Content-Type', 'image/svg+xml');

        $this->assertMatchesRegularExpression('/^(<svg|<\?xml)/', $firstResponse->getContent());
        $this->assertNotSame($firstResponse->getContent(), $secondResponse->getContent());
    }
}
