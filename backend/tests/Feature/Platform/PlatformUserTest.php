<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlatformUserTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_non_super_admin_cannot_list_or_update_users(): void
    {
        $user = User::factory()->create();
        $target = User::factory()->create();

        $headers = $this->actingAsUser($user);
        $this->getJson('/api/v1/platform/users', $headers)->assertStatus(403);
        $this->patchJson("/api/v1/platform/users/{$target->id}", ['status' => 'suspended'], $headers)->assertStatus(403);
    }

    public function test_super_admin_can_list_users_with_roles_and_filters(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true, 'name' => 'Platform Admin']);
        $owner = User::factory()->create(['name' => 'Restaurant Owner', 'status' => 'active']);
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Dhaka Bistro']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $suspended = User::factory()->create(['name' => 'Suspended User', 'status' => 'suspended']);

        $headers = $this->actingAsUser($admin);

        $all = $this->getJson('/api/v1/platform/users', $headers);
        $all->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.per_page', 20)
            ->assertJsonPath('meta.has_more', false)
            ->assertJsonPath('data.0.id', $admin->id)
            ->assertJsonPath('data.0.is_super_admin', true)
            ->assertJsonPath('data.1.id', $owner->id)
            ->assertJsonPath('data.1.memberships.0.role', 'owner')
            ->assertJsonPath('data.1.memberships.0.restaurant.name', 'Dhaka Bistro');

        $this->getJson('/api/v1/platform/users?q=Restaurant', $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $owner->id);

        $this->getJson('/api/v1/platform/users?status=suspended', $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $suspended->id);

        $this->getJson('/api/v1/platform/users?role=super_admin', $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $admin->id);
    }

    public function test_super_admin_user_list_uses_cursor_pages_and_recovers_from_malformed_cursor(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true, 'name' => 'AA Admin']);
        foreach (range(1, 4) as $index) {
            $user = User::factory()->create(['name' => sprintf('User %02d', $index)]);
            $restaurant = Restaurant::factory()->active()->create();
            RestaurantMember::factory()->create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $user->id,
                'role' => MemberRole::Waiter,
                'status' => MemberStatus::Active,
            ]);
        }

        $headers = $this->actingAsUser($admin);
        $first = $this->getJson('/api/v1/platform/users?per_page=2', $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $admin->id)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.has_more', true);
        $next = $first->json('meta.next_cursor');
        $this->assertIsString($next);

        $second = $this->getJson('/api/v1/platform/users?per_page=2&cursor='.urlencode($next), $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'User 02')
            ->assertJsonPath('meta.has_more', true);
        $previous = $second->json('meta.prev_cursor');
        $this->assertIsString($previous);

        $this->getJson('/api/v1/platform/users?per_page=2&cursor='.urlencode($previous), $headers)
            ->assertOk()
            ->assertJsonPath('data.0.id', $admin->id);
        $this->getJson('/api/v1/platform/users?per_page=2&cursor=malformed', $headers)
            ->assertOk()
            ->assertJsonPath('data.0.id', $admin->id);

        $this->getJson('/api/v1/platform/users?role=waiter&per_page=2', $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.has_more', true);
    }

    public function test_super_admin_can_suspend_reactivate_and_promote_users(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $target = User::factory()->create([
            'email' => 'member@example.com',
            'password' => Hash::make('password123'),
            'status' => 'active',
        ]);
        $target->createToken('bff');
        $headers = $this->actingAsUser($admin);

        $this->patchJson("/api/v1/platform/users/{$target->id}", ['status' => 'suspended'], $headers)
            ->assertOk()
            ->assertJsonPath('data.status', 'suspended');

        $this->assertSame(0, $target->tokens()->count());
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'user.updated',
            'entity_id' => $target->id,
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'password123',
        ])->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'account_suspended');

        $this->patchJson("/api/v1/platform/users/{$target->id}", [
            'status' => 'active',
            'is_super_admin' => true,
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.is_super_admin', true);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'password123',
        ]);
        $login->assertOk();
        $this->assertNotNull($target->fresh()?->last_login_at);
        $this->assertNotNull($login->json('data.user.last_login_at'));
    }

    public function test_super_admin_cannot_suspend_or_demote_themselves(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $this->patchJson("/api/v1/platform/users/{$admin->id}", ['status' => 'suspended'], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'cannot_modify_self');

        $this->patchJson("/api/v1/platform/users/{$admin->id}", ['is_super_admin' => false], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'cannot_modify_self');

        $this->assertTrue($admin->fresh()?->is_super_admin);
        $this->assertSame('active', $admin->fresh()?->status);
    }
}
