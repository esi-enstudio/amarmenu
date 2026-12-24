<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class SubscriptionRenewalReminderTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();

        parent::tearDown();
    }

    private function addOwner(Restaurant $restaurant): User
    {
        $owner = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        return $owner;
    }

    public function test_command_sends_threshold_reminders_and_skips_unmatched_days(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');

        $owners = [
            $this->addOwner(Restaurant::factory()->active()->create([
                'subscription_expires_at' => CarbonImmutable::now()->addDays(30),
            ])),
            $this->addOwner(Restaurant::factory()->active()->create([
                'subscription_expires_at' => CarbonImmutable::now()->addDays(7),
            ])),
            $this->addOwner(Restaurant::factory()->active()->create([
                'subscription_expires_at' => CarbonImmutable::now()->addDays(1),
            ])),
            $this->addOwner(Restaurant::factory()->active()->create([
                'subscription_expires_at' => CarbonImmutable::now(),
            ])),
            $this->addOwner(Restaurant::factory()->active()->create([
                'subscription_expires_at' => CarbonImmutable::now()->addDays(29),
            ])),
        ];

        Artisan::call('subscription:send-renewal-reminders');

        $this->assertSame(1, $owners[0]->notifications()->count());
        $this->assertSame(1, $owners[1]->notifications()->count());
        $this->assertSame(1, $owners[2]->notifications()->count());
        $this->assertSame(1, $owners[3]->notifications()->count());
        $this->assertSame(0, $owners[4]->notifications()->count());

        $this->assertSame(
            'subscription.renewal_reminder',
            $owners[0]->notifications()->firstOrFail()->data['type'],
        );
        $this->assertSame(30, $owners[0]->notifications()->firstOrFail()->data['days_remaining']);
        $this->assertSame(7, $owners[1]->notifications()->firstOrFail()->data['days_remaining']);
        $this->assertSame(1, $owners[2]->notifications()->firstOrFail()->data['days_remaining']);
        $this->assertSame(0, $owners[3]->notifications()->firstOrFail()->data['days_remaining']);
    }

    public function test_command_uses_active_owners_only_and_deduplicates_expiry_cycles(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');

        $restaurant = Restaurant::factory()->active()->create([
            'subscription_expires_at' => CarbonImmutable::now()->addDays(7),
        ]);
        $activeOwner = $this->addOwner($restaurant);
        $inactiveOwner = User::factory()->create();
        $manager = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $inactiveOwner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Inactive,
        ]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $manager->id,
            'role' => MemberRole::Manager,
            'status' => MemberStatus::Active,
        ]);

        Artisan::call('subscription:send-renewal-reminders');
        Artisan::call('subscription:send-renewal-reminders');

        $this->assertSame(1, $activeOwner->notifications()->count());
        $this->assertSame(0, $inactiveOwner->notifications()->count());
        $this->assertSame(0, $manager->notifications()->count());

        $restaurant->subscription_expires_at = CarbonImmutable::now()->addDays(30);
        $restaurant->save();
        Artisan::call('subscription:send-renewal-reminders');

        $this->assertSame(2, $activeOwner->notifications()->count());
        $this->assertNotSame(
            $activeOwner->notifications()->orderByDesc('created_at')->get()[0]->data['reminder_key'],
            $activeOwner->notifications()->orderByDesc('created_at')->get()[1]->data['reminder_key'],
        );
    }

    public function test_command_skips_missing_and_past_expiries(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');

        $missingOwner = $this->addOwner(Restaurant::factory()->active()->create([
            'subscription_expires_at' => null,
        ]));
        $pastOwner = $this->addOwner(Restaurant::factory()->active()->create([
            'subscription_expires_at' => CarbonImmutable::now()->subDay(),
        ]));

        Artisan::call('subscription:send-renewal-reminders');

        $this->assertSame(0, $missingOwner->notifications()->count());
        $this->assertSame(0, $pastOwner->notifications()->count());
    }
}
