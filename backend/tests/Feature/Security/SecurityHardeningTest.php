<?php

namespace Tests\Feature\Security;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Notifications\RestaurantInvitation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $this->app['auth']->forgetGuards();
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    private function ownerWithRestaurant(array $restaurantAttributes = [], array $planLimits = []): array
    {
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(array_merge([
            'max_products' => null,
            'max_tables' => null,
            'max_staff' => null,
        ], $planLimits));
        $restaurant = Restaurant::factory()->active()->create(array_merge([
            'subscription_plan_id' => $plan->id,
        ], $restaurantAttributes));
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        return [$owner, $restaurant];
    }

    public function test_forgot_and_reset_password_responses_do_not_reveal_account_existence(): void
    {
        $existing = User::factory()->create(['email' => 'existing@example.com']);

        $existingForgot = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => $existing->email,
        ]);
        $missingForgot = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'missing@example.com',
        ]);

        $existingForgot->assertOk()->assertJsonPath('data.message', 'If the email exists, a reset link has been sent.');
        $missingForgot->assertOk()->assertJsonPath('data.message', 'If the email exists, a reset link has been sent.');
        $this->assertSame($existingForgot->json('data'), $missingForgot->json('data'));

        $existingReset = $this->postJson('/api/v1/auth/reset-password', [
            'token' => 'invalid-token',
            'email' => $existing->email,
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ]);
        $missingReset = $this->postJson('/api/v1/auth/reset-password', [
            'token' => 'invalid-token',
            'email' => 'missing@example.com',
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ]);

        $existingReset->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_reset_token')
            ->assertJsonPath('errors.0.message', 'This password reset link is invalid or expired.');
        $missingReset->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_reset_token')
            ->assertJsonPath('errors.0.message', 'This password reset link is invalid or expired.');
        $this->assertSame($existingReset->json('errors'), $missingReset->json('errors'));
    }

    public function test_suspended_restaurant_blocks_staff_access_except_owner_billing_and_notifications(): void
    {
        [$owner, $restaurant] = $this->ownerWithRestaurant(['status' => RestaurantStatus::Suspended]);
        $headers = $this->actingAsUser($owner);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders", $headers)
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'restaurant_suspended');
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/members/summary", $headers)
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'restaurant_suspended');
        $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", [
            'name' => 'Blocked category',
        ], $headers)
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'restaurant_suspended');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $headers)->assertOk();
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/notifications", $headers)->assertOk();
    }

    public function test_suspended_restaurant_blocks_realtime_channel_and_deprecated_user_auth_is_absent(): void
    {
        config(['realtime.enabled' => true]);
        [$owner, $restaurant] = $this->ownerWithRestaurant(['status' => RestaurantStatus::Suspended]);
        $orders = Broadcast::getChannels()->get('restaurants.{restaurantId}.orders');

        $this->assertFalse($orders($owner, $restaurant->id));

        config(['broadcasting.default' => 'reverb']);
        Broadcast::shouldReceive('resolveAuthenticatedUser')->never();
        $this->postJson('/api/v1/realtime/user-auth', ['socket_id' => '123.456'], $this->actingAsUser($owner))
            ->assertNotFound();
    }

    public function test_pending_invitation_hides_pii_and_blocks_manual_activation_until_accepted(): void
    {
        Notification::fake([RestaurantInvitation::class]);
        [$owner, $restaurant] = $this->ownerWithRestaurant();
        $manager = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $manager->id,
            'role' => MemberRole::Manager,
            'status' => MemberStatus::Active,
        ]);
        $target = User::factory()->create([
            'email' => 'victim@example.com',
            'name' => 'Victim Name',
            'phone' => '01712345678',
        ]);

        $created = $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => 'victim@example.com',
            'role' => 'cashier',
        ], $this->actingAsUser($manager))
            ->assertCreated()
            ->assertJsonPath('data.invitation_pending', true)
            ->assertJsonPath('data.user.email', 'victim@example.com')
            ->assertJsonMissingPath('data.user.name')
            ->assertJsonMissingPath('data.user.phone')
            ->assertJsonPath('meta', null);
        $memberId = $created->json('data.id');

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/members/{$memberId}", [
            'status' => MemberStatus::Active->value,
        ], $this->actingAsUser($manager))
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invitation_pending');
        $this->assertDatabaseHas('restaurant_members', [
            'id' => $memberId,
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

        $this->postJson('/api/v1/auth/invitations/accept', ['token' => 'wrong-token'], $this->actingAsUser($target))
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_invitation');

        $otherUser = User::factory()->create();
        $this->postJson('/api/v1/auth/invitations/accept', ['token' => $invitationToken], $this->actingAsUser($otherUser))
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_invitation');

        $this->postJson('/api/v1/auth/invitations/accept', ['token' => $invitationToken], $this->actingAsUser($target))
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.user.name', 'Victim Name');
        $this->assertDatabaseHas('audit_logs', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $target->id,
            'action' => 'restaurant_member.invitation_accepted',
        ]);
    }

    public function test_expired_and_suspended_restaurant_invitations_cannot_be_accepted(): void
    {
        Notification::fake([RestaurantInvitation::class]);
        [$owner, $restaurant] = $this->ownerWithRestaurant();
        $target = User::factory()->create(['email' => 'expiring@example.com']);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $target->email,
            'role' => 'waiter',
        ], $this->actingAsUser($owner))->assertCreated();
        $token = '';
        Notification::assertSentTo(
            $target,
            RestaurantInvitation::class,
            function (RestaurantInvitation $notification) use (&$token): bool {
                $token = $notification->token;

                return true;
            }
        );

        $this->travel(8)->days();
        $this->postJson('/api/v1/auth/invitations/accept', ['token' => $token], $this->actingAsUser($target))
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_invitation');

        $this->travelBack();
        $suspendedTarget = User::factory()->create(['email' => 'suspended-target@example.com']);
        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $suspendedTarget->email,
            'role' => 'cashier',
        ], $this->actingAsUser($owner))->assertCreated();
        $suspendedToken = '';
        Notification::assertSentTo(
            $suspendedTarget,
            RestaurantInvitation::class,
            function (RestaurantInvitation $notification) use (&$suspendedToken): bool {
                $suspendedToken = $notification->token;

                return true;
            }
        );
        $restaurant->update(['status' => RestaurantStatus::Suspended]);

        $this->postJson('/api/v1/auth/invitations/accept', ['token' => $suspendedToken], $this->actingAsUser($suspendedTarget))
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'restaurant_unavailable');
    }

    public function test_pending_invitations_count_toward_staff_limit_and_acceptance_excludes_self(): void
    {
        Notification::fake([RestaurantInvitation::class]);
        [$owner, $restaurant] = $this->ownerWithRestaurant([], ['max_staff' => 1]);
        $first = User::factory()->create(['email' => 'first-staff@example.com']);
        $headers = $this->actingAsUser($owner);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => $first->email,
            'role' => 'cashier',
        ], $headers)->assertCreated();

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/members", [
            'email' => 'second-staff@example.com',
            'role' => 'cashier',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded');

        $token = '';
        Notification::assertSentTo(
            $first,
            RestaurantInvitation::class,
            function (RestaurantInvitation $notification) use (&$token): bool {
                $token = $notification->token;

                return true;
            }
        );
        $this->postJson('/api/v1/auth/invitations/accept', ['token' => $token], $this->actingAsUser($first))
            ->assertOk()
            ->assertJsonPath('data.status', 'active');
    }

    public function test_login_account_limiter_blocks_distributed_ip_attempts(): void
    {
        User::factory()->create([
            'email' => 'distributed@example.com',
            'password' => bcrypt('password123'),
        ]);

        for ($i = 1; $i <= 10; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'distributed@example.com',
                'password' => 'wrong-password',
            ], ['X-Forwarded-For' => "203.0.113.{$i}"])->assertStatus(401);
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'distributed@example.com',
            'password' => 'wrong-password',
        ], ['X-Forwarded-For' => '203.0.113.11'])
            ->assertStatus(429)
            ->assertJsonPath('errors.0.code', 'too_many_requests');
    }

    public function test_restaurant_patch_rejects_restaurant_header_mismatch_and_policy_requires_membership(): void
    {
        [$owner, $restaurant] = $this->ownerWithRestaurant();
        $other = Restaurant::factory()->active()->create();
        $outsider = User::factory()->create();

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}", [
            'name' => 'Updated',
        ], array_merge($this->actingAsUser($owner), ['X-Restaurant-Id' => $other->id]))
            ->assertStatus(403)
            ->assertJsonPath('errors.0.code', 'forbidden');

        $this->assertFalse($outsider->can('view', $restaurant));
        $this->assertTrue($owner->can('view', $restaurant));
        $superAdmin = User::factory()->create(['is_super_admin' => true]);
        $this->assertTrue($superAdmin->can('view', $restaurant));
    }

    public function test_public_read_routes_are_rate_limited_and_public_availability_returns_429(): void
    {
        foreach ([
            '/api/v1/public/restaurant-slug' => 'throttle:60,1',
            '/api/v1/restaurants/demo/menu' => 'throttle:120,1',
            '/api/v1/restaurants/demo' => 'throttle:120,1',
            '/api/v1/public/orders/AM-0001' => 'throttle:120,1',
            '/api/v1/public/tables/abc' => 'throttle:120,1',
            '/api/v1/public/tables/abc/qr' => 'throttle:120,1',
            '/api/v1/public/restaurants/demo/menu-products/00000000-0000-0000-0000-000000000000/reviews' => 'throttle:120,1',
        ] as $path => $expectedMiddleware) {
            $route = Route::getRoutes()->match(Request::create($path, 'GET'));
            $this->assertContains($expectedMiddleware, $route->gatherMiddleware(), "{$path} must be throttled.");
        }

        for ($i = 0; $i < 10; $i++) {
            $this->getJson('/api/v1/public/account-availability?email=probe@example.com')->assertOk();
        }
        $this->getJson('/api/v1/public/account-availability?email=probe@example.com')
            ->assertStatus(429)
            ->assertJsonPath('errors.0.code', 'too_many_requests');
    }
}
