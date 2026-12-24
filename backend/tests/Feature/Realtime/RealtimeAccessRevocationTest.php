<?php

namespace Tests\Feature\Realtime;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RealtimeEventType;
use App\Jobs\PublishRealtimeOutboxEvent;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Support\Realtime\RealtimeAccessRevoker;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Broadcasting\Broadcasters\NullBroadcaster;
use Illuminate\Contracts\Broadcasting\Factory as BroadcastingFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class RealtimeAccessRevocationTest extends TestCase
{
    use RefreshDatabase;

    public function test_membership_role_and_status_changes_write_control_events_only_when_access_changes(): void
    {
        config(['realtime.enabled' => true]);
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
        ]);
        $target = User::factory()->create();
        $member = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $target->id,
            'role' => MemberRole::Waiter,
        ]);
        $headers = $this->tokenHeaders($owner);

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/members/{$member->id}", [
            'role' => MemberRole::Kitchen->value,
        ], $headers)->assertOk();

        $this->assertControlEventCount($target, $restaurant, 1);
        $channels = Broadcast::getChannels();
        $this->assertTrue($channels->get('restaurants.{restaurantId}.kitchen')($target->fresh(), $restaurant->id));
        $this->assertFalse($channels->get('restaurants.{restaurantId}.bills')($target->fresh(), $restaurant->id));

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/members/{$member->id}", [
            'role' => MemberRole::Kitchen->value,
        ], $headers)->assertOk();

        $this->assertControlEventCount($target, $restaurant, 1);

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/members/{$member->id}", [
            'status' => MemberStatus::Inactive->value,
        ], $headers)->assertOk();

        $this->assertControlEventCount($target, $restaurant, 2);
    }

    public function test_membership_deletion_writes_a_control_event_for_the_removed_user(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
        ]);
        $target = User::factory()->create();
        $member = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $target->id,
            'role' => MemberRole::Waiter,
        ]);

        $this->deleteJson(
            "/api/v1/restaurants/{$restaurant->id}/members/{$member->id}",
            [],
            $this->tokenHeaders($owner),
        )->assertOk();

        $this->assertDatabaseMissing('restaurant_members', ['id' => $member->id]);
        $this->assertControlEventCount($target, $restaurant, 1);
    }

    public function test_suspending_a_user_writes_one_control_event_per_active_membership(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $target = User::factory()->create();
        $target->createToken('revoked-on-suspension');
        $activeRestaurants = Restaurant::factory()->active()->count(2)->create();
        foreach ($activeRestaurants as $restaurant) {
            RestaurantMember::factory()->create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $target->id,
                'role' => MemberRole::Waiter,
                'status' => MemberStatus::Active,
            ]);
        }
        $inactiveRestaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $inactiveRestaurant->id,
            'user_id' => $target->id,
            'role' => MemberRole::Kitchen,
            'status' => MemberStatus::Inactive,
        ]);

        $this->patchJson(
            "/api/v1/platform/users/{$target->id}",
            ['status' => 'suspended'],
            $this->tokenHeaders($admin),
        )->assertOk();

        $events = RealtimeOutboxEvent::query()
            ->where('aggregate_type', 'staff_user')
            ->where('aggregate_id', $target->id)
            ->where('event_type', RealtimeEventType::StaffAccessRevoked)
            ->get();

        $this->assertCount(2, $events);
        $this->assertEqualsCanonicalizing(
            $activeRestaurants->pluck('id')->all(),
            $events->pluck('restaurant_id')->all(),
        );
        $this->assertSame(0, $target->tokens()->count());
        foreach ($events as $event) {
            $this->assertSame([], $event->payload);
        }
    }

    public function test_control_event_terminates_user_connections_without_broadcasting(): void
    {
        config(['realtime.enabled' => true]);

        $restaurant = Restaurant::factory()->active()->create();
        $target = User::factory()->create();
        $event = $this->leasedControlEvent($restaurant, $target);

        $pusher = new class($target->id)
        {
            /** @var list<string> */
            public array $terminatedUserIds = [];

            public function __construct(private readonly string $expectedUserId) {}

            public function terminateUserConnections(string $userId): object
            {
                if ($userId !== $this->expectedUserId) {
                    throw new \RuntimeException('Unexpected user ID.');
                }

                $this->terminatedUserIds[] = $userId;

                return (object) [];
            }
        };
        $broadcaster = new class($pusher) extends NullBroadcaster
        {
            public function __construct(private readonly object $pusher) {}

            public function getPusher(): object
            {
                return $this->pusher;
            }
        };
        $broadcasting = Mockery::mock(BroadcastingFactory::class);
        $broadcasting->shouldReceive('connection')->once()->with('reverb')->andReturn($broadcaster);
        $this->app->instance(
            RealtimeAccessRevoker::class,
            new RealtimeAccessRevoker(app(RealtimeOutboxWriter::class), $broadcasting),
        );

        (new PublishRealtimeOutboxEvent($event->id, (string) $event->lease_token))->handle();

        $this->assertNotNull($event->fresh()->published_at, $event->fresh()->last_error ?? '');
        $this->assertSame(0, $event->fresh()->delivery_attempts);
        $this->assertSame([$target->id], $pusher->terminatedUserIds);
    }

    public function test_failed_user_connection_termination_leaves_the_control_event_retryable(): void
    {
        config(['realtime.enabled' => true]);

        $restaurant = Restaurant::factory()->active()->create();
        $target = User::factory()->create();
        $event = $this->leasedControlEvent($restaurant, $target);
        $pusher = new class
        {
            public function terminateUserConnections(string $userId): never
            {
                throw new \RuntimeException('sensitive-reverb-error');
            }
        };
        $broadcaster = new class($pusher) extends NullBroadcaster
        {
            public function __construct(private readonly object $pusher) {}

            public function getPusher(): object
            {
                return $this->pusher;
            }
        };
        $broadcasting = Mockery::mock(BroadcastingFactory::class);
        $broadcasting->shouldReceive('connection')->once()->with('reverb')->andReturn($broadcaster);
        $this->app->instance(
            RealtimeAccessRevoker::class,
            new RealtimeAccessRevoker(app(RealtimeOutboxWriter::class), $broadcasting),
        );

        (new PublishRealtimeOutboxEvent($event->id, (string) $event->lease_token))->handle();

        $event = $event->fresh();
        $this->assertSame(1, $event->delivery_attempts);
        $this->assertSame(\RuntimeException::class, $event->last_error);
        $this->assertNull($event->published_at);
        $this->assertNull($event->lease_token);
    }

    /**
     * @return array<string, string>
     */
    private function tokenHeaders(User $user): array
    {
        return ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken];
    }

    private function assertControlEventCount(User $user, Restaurant $restaurant, int $count): void
    {
        $this->assertSame($count, RealtimeOutboxEvent::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('aggregate_type', 'staff_user')
            ->where('aggregate_id', $user->id)
            ->where('event_type', RealtimeEventType::StaffAccessRevoked)
            ->count());
    }

    private function leasedControlEvent(Restaurant $restaurant, User $user): RealtimeOutboxEvent
    {
        return RealtimeOutboxEvent::query()->create([
            'restaurant_id' => $restaurant->id,
            'event_type' => RealtimeEventType::StaffAccessRevoked,
            'schema_version' => 1,
            'aggregate_type' => 'staff_user',
            'aggregate_id' => $user->id,
            'source_reference' => 'staff_access_revoked:test:'.Str::uuid(),
            'payload' => [],
            'created_at' => now(),
            'available_at' => now(),
            'delivery_attempts' => 0,
            'lease_token' => (string) Str::uuid(),
            'lease_expires_at' => now()->addMinutes(4),
        ]);
    }
}
