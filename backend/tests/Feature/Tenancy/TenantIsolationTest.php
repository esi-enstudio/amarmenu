<?php

namespace Tests\Feature\Tenancy;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;
        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_user_cannot_list_or_access_another_restaurants_members(): void
    {
        $userA = User::factory()->create();
        $restaurantA = Restaurant::factory()->active()->create(['slug' => 'rest-a']);
        $restaurantB = Restaurant::factory()->active()->create(['slug' => 'rest-b']);
        RestaurantMember::factory()->create(['restaurant_id' => $restaurantA->id, 'user_id' => $userA->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);

        $userB = User::factory()->create(['email' => 'b@example.com']);
        $memberB = RestaurantMember::factory()->create(['restaurant_id' => $restaurantB->id, 'user_id' => $userB->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);

        $headers = $this->actingAsUser($userA);

        $this->getJson("/api/v1/restaurants/{$restaurantA->id}/members", $headers)->assertOk();
        $this->getJson("/api/v1/restaurants/{$restaurantB->id}/members", $headers)->assertStatus(403);
        $this->patchJson("/api/v1/restaurants/{$restaurantB->id}/members/{$memberB->id}", ['role' => 'manager'], $headers)->assertStatus(403);
        $this->deleteJson("/api/v1/restaurants/{$restaurantB->id}/members/{$memberB->id}", [], $headers)->assertStatus(403);
    }

    public function test_user_cannot_use_other_restaurant_id_to_manage_members(): void
    {
        $userA = User::factory()->create();
        $restaurantA = Restaurant::factory()->active()->create();
        $restaurantB = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurantA->id, 'user_id' => $userA->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);
        $target = User::factory()->create(['email' => 'target@example.com']);

        $headers = $this->actingAsUser($userA);
        $headers['X-Restaurant-Id'] = $restaurantB->id;

        $this->postJson("/api/v1/restaurants/{$restaurantB->id}/members", [
            'email' => $target->email,
            'role' => 'cashier',
        ], $headers)->assertStatus(403);

        $this->assertDatabaseMissing('restaurant_members', [
            'restaurant_id' => $restaurantB->id,
            'user_id' => $target->id,
        ]);
    }

    public function test_cashier_cannot_manage_members(): void
    {
        $cashier = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $cashier->id, 'role' => MemberRole::Cashier, 'status' => MemberStatus::Active]);
        $target = User::factory()->create(['email' => 'target@example.com']);

        $headers = $this->actingAsUser($cashier);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/members", $headers)->assertStatus(403);
        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $target->email,
            'role' => 'kitchen',
        ], $headers)->assertStatus(403);
    }
}
