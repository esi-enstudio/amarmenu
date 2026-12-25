<?php

namespace Tests\Feature\Membership;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Notifications\RestaurantInvitation;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class RestaurantMemberTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $this->app['auth']->forgetGuards();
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

    public function test_owner_can_add_member_for_an_unregistered_email_and_send_password_setup_link(): void
    {
        Notification::fake([ResetPassword::class]);
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $owner->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);

        $createdResponse = $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => 'missing@example.com',
            'name' => 'Kitchen Staff',
            'role' => 'kitchen',
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->assertJsonPath('data.user.email', 'missing@example.com')
            ->assertJsonPath('data.role', 'kitchen')
            ->assertJsonPath('data.status', 'inactive')
            ->assertJsonPath('data.invitation_pending', true)
            ->assertJsonMissingPath('data.user.name')
            ->assertJsonPath('meta', null);
        $this->assertFalse($createdResponse->json('meta.account_created') ?? false);

        $createdUser = User::query()->where('email', 'missing@example.com')->firstOrFail();
        $this->assertDatabaseHas('restaurant_members', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $createdUser->id,
            'role' => 'kitchen',
            'status' => 'inactive',
            'password_setup_required' => true,
        ]);
        $this->assertNotNull(RestaurantMember::query()->where('user_id', $createdUser->id)->value('invited_at'));

        config(['app.frontend_url' => 'https://menu.example']);
        $resetToken = '';
        Notification::assertSentTo(
            $createdUser,
            ResetPassword::class,
            function (ResetPassword $notification) use ($createdUser, &$resetToken): bool {
                $resetToken = $notification->token;
                $mail = $notification->toMail($createdUser);

                return str_starts_with($mail->actionUrl, 'https://menu.example/reset-password?')
                    && str_contains($mail->actionUrl, 'email=missing%40example.com')
                    && str_contains($mail->actionUrl, 'token='.$notification->token);
            }
        );

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => $createdUser->email,
            'password' => 'new-kitchen-password',
            'password_confirmation' => 'new-kitchen-password',
        ])->assertOk();

        $this->assertDatabaseHas('restaurant_members', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $createdUser->id,
            'status' => 'active',
            'password_setup_required' => false,
            'invited_at' => null,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $createdUser->id,
            'action' => 'restaurant_member.invitation_accepted',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => $createdUser->email,
            'password' => 'new-kitchen-password',
        ])->assertOk();
    }

    public function test_owner_can_add_an_existing_user_using_a_case_insensitive_email(): void
    {
        Notification::fake([RestaurantInvitation::class]);
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $owner->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);
        $target = User::factory()->create(['email' => 'Staff@Example.com', 'name' => 'Private Name', 'phone' => '01712345678']);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => 'staff@example.com',
            'role' => 'kitchen',
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->assertJsonPath('data.user.id', $target->id)
            ->assertJsonPath('data.user.email', $target->email)
            ->assertJsonMissingPath('data.user.name')
            ->assertJsonMissingPath('data.user.phone')
            ->assertJsonPath('data.invitation_pending', true)
            ->assertJsonPath('meta', null);

        $this->assertDatabaseCount('users', 2);
        $this->assertDatabaseHas('restaurant_members', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $target->id,
            'status' => 'inactive',
        ]);

        $invitationToken = '';
        Notification::assertSentTo(
            $target,
            RestaurantInvitation::class,
            function (RestaurantInvitation $notification) use (&$invitationToken): bool {
                $invitationToken = $notification->token;

                return $invitationToken !== '';
            }
        );
        $member = RestaurantMember::query()->where('user_id', $target->id)->firstOrFail();
        $this->assertSame(hash('sha256', $invitationToken), $member->invitation_token_hash);
        $this->assertNotNull($member->invitation_expires_at);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'STAFF@example.com',
            'password' => 'password',
        ])->assertOk();

        $this->postJson('/api/v1/auth/invitations/accept', [
            'token' => $invitationToken,
        ], $this->actingAsUser($target))->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.invitation_pending', false);
        $this->assertDatabaseHas('restaurant_members', [
            'id' => $member->id,
            'status' => 'active',
            'invited_at' => null,
            'invitation_token_hash' => null,
        ]);
    }

    public function test_waiter_can_view_orders_but_cannot_manage_tables(): void
    {
        Notification::fake([RestaurantInvitation::class]);
        $owner = User::factory()->create();
        $waiter = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $waiter->email,
            'role' => 'waiter',
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->assertJsonPath('data.role', 'waiter');

        $waiterHeaders = $this->actingAsUser($waiter);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders", $waiterHeaders)->assertForbidden();

        $invitationToken = '';
        Notification::assertSentTo(
            $waiter,
            RestaurantInvitation::class,
            function (RestaurantInvitation $notification) use (&$invitationToken): bool {
                $invitationToken = $notification->token;

                return true;
            }
        );
        $this->postJson('/api/v1/auth/invitations/accept', ['token' => $invitationToken], $waiterHeaders)
            ->assertOk();

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders", $waiterHeaders)->assertOk();
    }

    public function test_member_list_uses_tenant_scoped_cursor_pagination_and_recovers_from_malformed_cursor(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        $ownerMember = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $ownerMember->forceFill(['created_at' => now()->subDays(10)])->save();
        foreach (range(1, 4) as $index) {
            $memberUser = User::factory()->create(['name' => sprintf('Member %02d', $index)]);
            $member = RestaurantMember::factory()->create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $memberUser->id,
                'role' => MemberRole::Cashier,
                'status' => MemberStatus::Active,
            ]);
            $member->forceFill(['created_at' => now()->subDays(5 - $index)])->save();
        }
        $otherRestaurant = Restaurant::factory()->active()->create();
        $foreignUser = User::factory()->create(['name' => 'Foreign Member']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $otherRestaurant->id,
            'user_id' => $foreignUser->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        $headers = $this->actingAsUser($owner);
        $path = "/api/v1/restaurants/{$restaurant->id}/members";
        $first = $this->getJson("{$path}?per_page=2", $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.user.name', $owner->name)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.has_more', true);
        $next = $first->json('meta.next_cursor');
        $this->assertIsString($next);

        $second = $this->getJson("{$path}?per_page=2&cursor=".urlencode($next), $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.has_more', true);
        $previous = $second->json('meta.prev_cursor');
        $this->assertIsString($previous);

        $this->getJson("{$path}?per_page=2&cursor=".urlencode($previous), $headers)
            ->assertOk()
            ->assertJsonPath('data.0.user.name', $owner->name);
        $this->getJson("{$path}?per_page=2&cursor=malformed", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.user.name', $owner->name);

        $this->getJson("{$path}/summary", $headers)
            ->assertOk()
            ->assertJsonPath('data.total_members', 5)
            ->assertJsonPath('data.active_members', 5);

        $allNames = collect($first->json('data'))
            ->merge($second->json('data'))
            ->merge($this->getJson("{$path}?per_page=10", $headers)->json('data'))
            ->pluck('user.name');
        $this->assertFalse($allNames->contains('Foreign Member'));
        $this->assertTrue($allNames->contains($owner->name));
    }

    public function test_manager_cannot_assign_or_modify_owner_role(): void
    {
        $owner = User::factory()->create();
        $manager = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        $ownerMember = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $managerMember = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $manager->id,
            'role' => MemberRole::Manager,
            'status' => MemberStatus::Active,
        ]);
        $headers = $this->actingAsUser($manager);
        $base = "/api/v1/restaurants/{$restaurant->id}/members";

        $this->postJson($base, ['email' => 'new-owner@example.com', 'role' => 'owner'], $headers)
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'forbidden');
        $this->assertDatabaseMissing('users', ['email' => 'new-owner@example.com']);

        $this->patchJson("{$base}/{$managerMember->id}", ['role' => 'owner'], $headers)
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'forbidden');
        $this->assertSame(MemberRole::Manager->value, $managerMember->fresh()->role->value);

        $this->patchJson("{$base}/{$ownerMember->id}", ['role' => 'manager'], $headers)
            ->assertStatus(403);
        $this->patchJson("{$base}/{$ownerMember->id}", ['status' => 'inactive'], $headers)
            ->assertStatus(403);
        $this->deleteJson("{$base}/{$ownerMember->id}", [], $headers)
            ->assertStatus(403);
        $this->assertSame(MemberRole::Owner->value, $ownerMember->fresh()->role->value);
        $this->assertSame(MemberStatus::Active->value, $ownerMember->fresh()->status->value);

        $create = $this->postJson($base, ['email' => 'cashier@example.com', 'role' => 'cashier'], $headers)
            ->assertCreated();
        $memberId = $create->json('data.id');
        $this->patchJson("{$base}/{$memberId}", ['role' => 'waiter'], $headers)
            ->assertOk()
            ->assertJsonPath('data.role', 'waiter');
        $this->deleteJson("{$base}/{$memberId}", [], $headers)->assertOk();
    }

    public function test_owner_and_super_admin_can_assign_owner_role(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $cashier = User::factory()->create();
        $cashierMember = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $cashier->id,
            'role' => MemberRole::Cashier,
            'status' => MemberStatus::Active,
        ]);

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/members/{$cashierMember->id}",
            ['role' => 'owner'],
            $this->actingAsUser($owner),
        )->assertOk()->assertJsonPath('data.role', 'owner');

        $superAdmin = User::factory()->create(['is_super_admin' => true]);
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/members",
            ['email' => 'second-owner@example.com', 'role' => 'owner'],
            $this->actingAsUser($superAdmin),
        )->assertCreated()->assertJsonPath('data.role', 'owner');
    }
}
