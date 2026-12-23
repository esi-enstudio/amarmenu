<?php

namespace Tests\Feature\Tables;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RestaurantTableManagementTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_owner_can_manage_tables_for_own_restaurant(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        $headers = $this->actingAsUser($owner);

        $table = $this->postJson("/api/v1/restaurants/{$restaurant->id}/tables", [
            'name' => 'Table 1',
        ], $headers)->assertStatus(201)->json('data');

        $this->assertNotEmpty($table['code']);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9_-]+$/', $table['code']);

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/tables/{$table['id']}", [
            'name' => 'Table A',
        ], $headers)->assertOk();

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/tables", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Table A');

        $this->deleteJson("/api/v1/restaurants/{$restaurant->id}/tables/{$table['id']}", [], $headers)
            ->assertOk();
    }

    public function test_user_cannot_manage_another_restaurants_tables(): void
    {
        $userA = User::factory()->create();
        $restaurantA = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurantA->id,
            'user_id' => $userA->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        $restaurantB = Restaurant::factory()->active()->create();
        $tableB = RestaurantTable::factory()->create([
            'restaurant_id' => $restaurantB->id,
            'name' => 'B Table',
        ]);

        $headers = $this->actingAsUser($userA);

        $this->getJson("/api/v1/restaurants/{$restaurantB->id}/tables", $headers)->assertStatus(403);
        $this->postJson("/api/v1/restaurants/{$restaurantB->id}/tables", ['name' => 'X'], $headers)->assertStatus(403);
        $this->patchJson("/api/v1/restaurants/{$restaurantB->id}/tables/{$tableB->id}", ['name' => 'Y'], $headers)->assertStatus(404);
        $this->deleteJson("/api/v1/restaurants/{$restaurantB->id}/tables/{$tableB->id}", [], $headers)->assertStatus(404);
    }

    public function test_table_index_returns_tenant_scoped_cursor_pages_and_recovers_from_malformed_cursor(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $otherRestaurant = Restaurant::factory()->active()->create();

        foreach (['Table A', 'Table B', 'Table C', 'Table D', 'Table E'] as $name) {
            RestaurantTable::factory()->create([
                'restaurant_id' => $restaurant->id,
                'name' => $name,
            ]);
        }
        RestaurantTable::factory()->create([
            'restaurant_id' => $otherRestaurant->id,
            'name' => 'Foreign table',
        ]);

        $url = "/api/v1/restaurants/{$restaurant->id}/tables";
        $headers = $this->actingAsUser($owner);
        $firstPage = $this->getJson("{$url}?per_page=2", $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.has_more', true);

        $nextCursor = $firstPage->json('meta.next_cursor');
        $this->assertIsString($nextCursor);
        $secondPage = $this->getJson(
            "{$url}?per_page=2&cursor=".urlencode($nextCursor),
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 2);

        $previousCursor = $secondPage->json('meta.prev_cursor');
        $this->assertIsString($previousCursor);
        $this->getJson(
            "{$url}?per_page=2&cursor=".urlencode($previousCursor),
            $headers,
        )->assertOk()->assertJsonPath('data.0.name', 'Table A');

        $this->getJson("{$url}?per_page=2&cursor=malformed", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Table A')
            ->assertJsonCount(2, 'data');

        $names = collect($firstPage->json('data'))
            ->merge($secondPage->json('data'))
            ->pluck('name');
        $this->assertFalse($names->contains('Foreign table'));
    }

    #[DataProvider('cashierWaiterAndKitchenRoles')]
    public function test_cashier_waiter_and_kitchen_cannot_manage_tables(MemberRole $role): void
    {
        $user = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => $role,
            'status' => MemberStatus::Active,
        ]);

        $headers = $this->actingAsUser($user);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/tables", [
            'name' => 'Nope',
        ], $headers)->assertStatus(403);
    }

    public static function cashierWaiterAndKitchenRoles(): array
    {
        return [
            'cashier' => [MemberRole::Cashier],
            'waiter' => [MemberRole::Waiter],
            'kitchen' => [MemberRole::Kitchen],
        ];
    }
}
