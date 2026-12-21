<?php

namespace Tests\Feature\Restaurant;

use App\Enums\MemberRole;
use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RestaurantManagementTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_non_admin_cannot_list_or_approve_or_suspend_restaurants(): void
    {
        $user = User::factory()->create(['is_super_admin' => false]);
        $restaurant = Restaurant::factory()->create();
        $headers = $this->actingAsUser($user);

        $this->getJson('/api/v1/restaurants', $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/approve", [], $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/suspend", [], $headers)->assertStatus(403);
    }

    public function test_super_admin_can_approve_pending_restaurant(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->create(['status' => RestaurantStatus::Pending, 'approved_at' => null]);

        $response = $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/approve", [], $this->actingAsUser($admin));

        $response->assertOk()->assertJsonPath('data.status', RestaurantStatus::Active->value);
        $this->assertNotNull($response->json('data.approved_at'));
        $this->assertDatabaseHas('restaurants', ['id' => $restaurant->id, 'status' => RestaurantStatus::Active->value]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'restaurant.approved', 'entity_id' => $restaurant->id]);
    }

    public function test_super_admin_can_reject_and_suspend_restaurant(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $pending = Restaurant::factory()->create(['status' => RestaurantStatus::Pending]);
        $active = Restaurant::factory()->active()->create();

        $this->postJson("/api/v1/platform/restaurants/{$pending->id}/reject", [], $this->actingAsUser($admin))
            ->assertOk()->assertJsonPath('data.status', RestaurantStatus::Rejected->value);

        $this->postJson("/api/v1/platform/restaurants/{$active->id}/suspend", [], $this->actingAsUser($admin))
            ->assertOk()->assertJsonPath('data.status', RestaurantStatus::Suspended->value);
    }

    public function test_approving_non_pending_restaurant_returns_422(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->active()->create();

        $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/approve", [], $this->actingAsUser($admin))
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_status_transition');
    }

    public function test_super_admin_restaurant_list_is_dynamic_and_ordered_by_registration(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $older = Restaurant::factory()->create(['name' => 'Older Restaurant']);
        $newer = Restaurant::factory()->create(['name' => 'Newer Restaurant']);
        $older->forceFill(['created_at' => now()->subDays(2)])->save();
        $newer->forceFill(['created_at' => now()->subDay()])->save();

        $response = $this->getJson('/api/v1/restaurants', $this->actingAsUser($admin));

        $response->assertOk()
            ->assertJsonPath('data.0.id', $newer->id)
            ->assertJsonPath('data.0.created_at', $newer->created_at?->toJSON())
            ->assertJsonPath('data.1.id', $older->id)
            ->assertJsonPath('meta.total', 2);

        $this->assertNotNull($response->json('data.0.created_at'));
    }

    public function test_owner_can_patch_own_restaurant_but_not_anothers(): void
    {
        $owner = User::factory()->create();
        $own = Restaurant::factory()->active()->create(['name' => 'Own']);
        $other = Restaurant::factory()->active()->create(['name' => 'Other']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $own->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);
        $headers = $this->actingAsUser($owner);

        $this->patchJson("/api/v1/restaurants/{$own->id}", ['name' => 'Own Updated'], $headers)
            ->assertOk()->assertJsonPath('data.name', 'Own Updated');

        $this->patchJson("/api/v1/restaurants/{$other->id}", ['name' => 'Hacked'], $headers)
            ->assertStatus(403);

        $this->assertDatabaseHas('restaurants', ['id' => $other->id, 'name' => 'Other']);
    }

    public function test_public_slug_lookup_returns_safe_fields_and_404_for_unknown(): void
    {
        Restaurant::factory()->active()->create([
            'name' => 'Public R',
            'slug' => 'public-r',
            'phone' => '01700',
        ]);

        $response = $this->getJson('/api/v1/restaurants/public-r');
        $response->assertOk()
            ->assertJsonPath('data.slug', 'public-r')
            ->assertJsonPath('data.name', 'Public R')
            ->assertJsonMissingPath('data.is_super_admin');

        $this->getJson('/api/v1/restaurants/nope')->assertStatus(404)->assertJsonPath('errors.0.code', 'not_found');
    }
}
