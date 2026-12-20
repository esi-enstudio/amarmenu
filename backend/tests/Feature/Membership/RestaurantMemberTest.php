<?php

namespace Tests\Feature\Membership;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RestaurantMemberTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;
        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_owner_can_add_update_and_remove_member(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $owner->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);
        $target = User::factory()->create(['email' => 'staff@example.com']);
        $headers = $this->actingAsUser($owner);

        $create = $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $target->email,
            'role' => 'cashier',
        ], $headers);
        $create->assertStatus(201)->assertJsonPath('data.role', 'cashier');
        $memberId = $create->json('data.id');

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/members/{$memberId}", ['role' => 'manager'], $headers)
            ->assertOk()->assertJsonPath('data.role', 'manager');

        $this->deleteJson("/api/v1/restaurants/{$restaurant->id}/members/{$memberId}", [], $headers)
            ->assertOk();

        $this->assertDatabaseMissing('restaurant_members', ['id' => $memberId]);
    }

    public function test_cannot_remove_last_owner_or_duplicate_member(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        $ownerMember = RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $owner->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);
        $headers = $this->actingAsUser($owner);

        $this->deleteJson("/api/v1/restaurants/{$restaurant->id}/members/{$ownerMember->id}", [], $headers)
            ->assertStatus(422)->assertJsonPath('errors.0.code', 'last_owner');

        $dup = $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $owner->email,
            'role' => 'manager',
        ], $headers);
        $dup->assertStatus(422);
    }

    public function test_add_member_requires_existing_user(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $owner->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => 'missing@example.com',
            'role' => 'cashier',
        ], $this->actingAsUser($owner))->assertStatus(422)->assertJsonPath('errors.0.code', 'user_not_found');
    }
}
