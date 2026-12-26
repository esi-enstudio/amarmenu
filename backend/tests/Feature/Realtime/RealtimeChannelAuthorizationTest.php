<?php

namespace Tests\Feature\Realtime;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Support\Permissions\Permission;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class RealtimeChannelAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['realtime.enabled' => true]);
    }

    public function test_broadcast_auth_route_requires_sanctum_and_rate_limiting(): void
    {
        $this->postJson('/api/v1/broadcasting/auth', [
            'socket_id' => '123.456',
            'channel_name' => 'private-restaurants.'.fake()->uuid().'.orders',
        ])->assertUnauthorized();

        $route = Route::getRoutes()->match(Request::create('/api/v1/broadcasting/auth', 'POST'));

        $this->assertContains('auth:sanctum', $route->gatherMiddleware());
        $this->assertContains('throttle:60,1', $route->gatherMiddleware());
    }

    public function test_broadcast_auth_signs_only_the_current_staff_identity_for_presence_channels(): void
    {
        $channels = Broadcast::getChannels();
        config([
            'realtime.enabled' => true,
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'public-key',
            'broadcasting.connections.reverb.secret' => 'local-test-secret',
            'broadcasting.connections.reverb.app_id' => 'local-test-app',
        ]);
        $broadcaster = Broadcast::connection('reverb');

        foreach ($channels as $name => $callback) {
            $broadcaster->channel($name, $callback);
        }

        $restaurant = Restaurant::factory()->active()->create();
        $user = User::factory()->create(['status' => 'active']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Waiter,
            'status' => MemberStatus::Active,
        ]);

        $this->postJson('/api/v1/broadcasting/auth', [
            'socket_id' => '123.456',
            'channel_name' => "presence-staff-sockets.{$user->id}",
        ], ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken])->assertOk()
            ->assertJsonPath('channel_data', json_encode([
                'user_id' => $user->id,
                'user_info' => ['connected' => true],
            ]));
    }

    public function test_staff_presence_channel_only_authenticates_the_current_active_user(): void
    {
        $channel = Broadcast::getChannels()->get('staff-sockets.{userId}');
        $this->assertIsCallable($channel);

        $restaurant = Restaurant::factory()->active()->create();
        $user = User::factory()->create(['status' => 'active']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Waiter,
            'status' => MemberStatus::Active,
        ]);

        $otherStaff = User::factory()->create(['status' => 'active']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $otherStaff->id,
            'role' => MemberRole::Waiter,
            'status' => MemberStatus::Active,
        ]);
        $inactiveStaff = User::factory()->create(['status' => 'active']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $inactiveStaff->id,
            'role' => MemberRole::Waiter,
            'status' => MemberStatus::Inactive,
        ]);

        $this->assertSame(['connected' => true], $channel($user, $user->id));
        $this->assertFalse($channel($otherStaff, $user->id));
        $this->assertFalse($channel($inactiveStaff, $inactiveStaff->id));
    }

    public function test_staff_channel_callbacks_follow_the_permission_matrix_and_active_membership(): void
    {
        $channels = Broadcast::getChannels();
        $permissions = [
            'orders' => Permission::ORDERS_VIEW,
            'kitchen' => Permission::ORDERS_VIEW_KITCHEN,
            'serving' => Permission::ORDERS_SERVE,
            'bills' => Permission::BILLS_VIEW,
            'tables' => Permission::TABLES_VIEW,
            'reports' => Permission::REPORTS_VIEW,
        ];

        foreach ($permissions as $audience => $permission) {
            $callback = $channels->get("restaurants.{restaurantId}.{$audience}");
            $this->assertIsCallable($callback, "Missing channel authorization for {$audience}.");

            foreach (MemberRole::cases() as $role) {
                $restaurant = Restaurant::factory()->active()->create();
                $user = User::factory()->create(['status' => 'active']);
                RestaurantMember::factory()->create([
                    'restaurant_id' => $restaurant->id,
                    'user_id' => $user->id,
                    'role' => $role,
                    'status' => MemberStatus::Active,
                ]);
                $this->assertSame('active', $user->status);
                $this->assertNotNull($user->activeMembershipFor($restaurant));

                $this->assertSame(
                    in_array($permission, Permission::forRole($role), true),
                    $callback($user, $restaurant->id),
                    "{$role->value} authorization mismatch for {$audience}.",
                );
            }
        }

        $restaurant = Restaurant::factory()->active()->create();
        $anotherRestaurant = Restaurant::factory()->active()->create();
        $user = User::factory()->create(['status' => 'active']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $anotherRestaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Cashier,
            'status' => MemberStatus::Active,
        ]);
        $unrelatedRestaurant = Restaurant::factory()->active()->create();
        $orders = $channels->get('restaurants.{restaurantId}.orders');

        $this->assertTrue($orders($user, $restaurant->id));
        $this->assertTrue($orders($user, $anotherRestaurant->id));
        $this->assertFalse($orders($user, $unrelatedRestaurant->id));
        $this->assertFalse($orders(User::factory()->create(['is_super_admin' => true]), $restaurant->id));
    }

    public function test_inactive_memberships_and_suspended_users_cannot_authorize_channels(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $user = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Inactive,
        ]);
        $orders = Broadcast::getChannels()->get('restaurants.{restaurantId}.orders');

        $this->assertFalse($orders($user, $restaurant->id));

        $user->memberships()->update(['status' => MemberStatus::Active]);
        $user->status = 'suspended';
        $user->save();

        $this->assertFalse($orders($user, $restaurant->id));
    }

    public function test_channel_authentication_is_denied_while_realtime_is_disabled(): void
    {
        config(['realtime.enabled' => false]);
        $restaurant = Restaurant::factory()->active()->create();
        $user = User::factory()->create(['status' => 'active']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $orders = Broadcast::getChannels()->get('restaurants.{restaurantId}.orders');

        $this->assertFalse($orders($user, $restaurant->id));
    }

    public function test_invalid_restaurant_channel_ids_are_rejected_before_database_lookup(): void
    {
        $queriesWithInvalidRestaurantId = [];
        DB::listen(static function (QueryExecuted $query) use (&$queriesWithInvalidRestaurantId): void {
            if (in_array('not-a-uuid', $query->bindings, true)) {
                $queriesWithInvalidRestaurantId[] = $query->sql;
            }
        });

        $user = User::factory()->create(['status' => 'active']);
        $orders = Broadcast::getChannels()->get('restaurants.{restaurantId}.orders');

        $this->assertFalse($orders($user, 'not-a-uuid'));
        $this->assertSame([], $queriesWithInvalidRestaurantId);
    }
}
