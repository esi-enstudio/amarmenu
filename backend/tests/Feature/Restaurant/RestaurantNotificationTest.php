<?php

namespace Tests\Feature\Restaurant;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Notifications\SubscriptionRenewalReminder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class RestaurantNotificationTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        Auth::forgetGuards();

        return ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken];
    }

    private function addMembership(
        User $user,
        Restaurant $restaurant,
        MemberRole $role = MemberRole::Owner,
        MemberStatus $status = MemberStatus::Active,
    ): void {
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => $role,
            'status' => $status,
        ]);
    }

    private function submitPayment(
        User $owner,
        Restaurant $restaurant,
        SubscriptionPlan $plan,
        string $transactionId,
    ): string {
        $response = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription/payments",
            [
                'subscription_plan_id' => $plan->id,
                'method' => 'bkash',
                'amount' => $plan->price,
                'transaction_id' => $transactionId,
                'sender_reference' => '01712345678',
            ],
            $this->actingAsUser($owner),
        )->assertCreated();

        return (string) $response->json('data.id');
    }

    public function test_payment_lifecycle_notifies_every_active_restaurant_owner(): void
    {
        $owner = User::factory()->create();
        $coOwner = User::factory()->create();
        $manager = User::factory()->create();
        $inactiveOwner = User::factory()->create();
        $otherOwner = User::factory()->create();
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $this->addMembership($owner, $restaurant);
        $this->addMembership($coOwner, $restaurant);
        $this->addMembership($manager, $restaurant, MemberRole::Manager);
        $this->addMembership($inactiveOwner, $restaurant, MemberRole::Owner, MemberStatus::Inactive);
        $this->addMembership($otherOwner, $otherRestaurant);
        $plan = SubscriptionPlan::factory()->create([
            'price' => 1500,
            'is_active' => true,
        ]);

        $paymentId = $this->submitPayment($owner, $restaurant, $plan, 'TXN-OWNER-VERIFIED');

        $this->assertSame(
            'subscription_payment.submitted',
            $owner->notifications()->firstOrFail()->data['type'],
        );
        $this->assertSame(1, $coOwner->notifications()->count());
        $this->assertSame(0, $manager->notifications()->count());
        $this->assertSame(0, $inactiveOwner->notifications()->count());
        $this->assertSame(0, $otherOwner->notifications()->count());

        $this->postJson(
            "/api/v1/platform/payments/{$paymentId}/verify",
            [],
            $this->actingAsUser($admin),
        )->assertOk();

        $this->assertSame(2, $owner->notifications()->count());
        $this->assertSame(
            'subscription_payment.verified',
            $owner->notifications()->where('data->type', 'subscription_payment.verified')->firstOrFail()->data['type'],
        );
        $this->assertSame(2, $coOwner->notifications()->count());

        $rejectedPaymentId = $this->submitPayment($owner, $restaurant, $plan, 'TXN-OWNER-REJECTED');
        $this->postJson(
            "/api/v1/platform/payments/{$rejectedPaymentId}/reject",
            ['reason' => 'Transaction reference did not match.'],
            $this->actingAsUser($admin),
        )->assertOk();

        $rejectedNotification = $owner->notifications()
            ->where('data->type', 'subscription_payment.rejected')
            ->firstOrFail();
        $this->assertSame('Transaction reference did not match.', $rejectedNotification->data['rejection_reason']);
        $this->assertSame(4, $owner->notifications()->count());
        $this->assertSame(4, $coOwner->notifications()->count());
        $this->assertSame(0, $manager->notifications()->count());
        $this->assertSame(0, $otherOwner->notifications()->count());
    }

    public function test_owner_can_read_notifications_only_for_their_restaurant(): void
    {
        $owner = User::factory()->create();
        $coOwner = User::factory()->create();
        $manager = User::factory()->create();
        $otherOwner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $this->addMembership($owner, $restaurant);
        $this->addMembership($owner, $otherRestaurant);
        $this->addMembership($coOwner, $restaurant);
        $this->addMembership($manager, $restaurant, MemberRole::Manager);
        $this->addMembership($otherOwner, $otherRestaurant);
        $plan = SubscriptionPlan::factory()->create([
            'price' => 1500,
            'is_active' => true,
        ]);
        $headers = $this->actingAsUser($owner);

        $this->submitPayment($owner, $restaurant, $plan, 'TXN-OWNER-SCOPE-1');
        $this->submitPayment($owner, $restaurant, $plan, 'TXN-OWNER-SCOPE-2');
        $this->submitPayment($owner, $otherRestaurant, $plan, 'TXN-OWNER-SCOPE-3');

        $restaurantNotifications = "/api/v1/restaurants/{$restaurant->id}/notifications";
        $limited = $this->getJson("{$restaurantNotifications}?limit=1", $headers);
        $limited->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.unread_count', 2);

        $list = $this->getJson($restaurantNotifications, $headers);
        $list->assertOk()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.unread_count', 2);
        $notificationId = $list->json('data.items.0.id');

        $this->postJson(
            "{$restaurantNotifications}/{$notificationId}/read",
            [],
            $headers,
        )->assertOk()->assertJsonPath('data.unread_count', 1);

        $coOwnerNotificationId = $coOwner->notifications()->firstOrFail()->id;
        $this->postJson(
            "{$restaurantNotifications}/{$coOwnerNotificationId}/read",
            [],
            $headers,
        )->assertNotFound();

        $this->postJson(
            "{$restaurantNotifications}/read-all",
            [],
            $headers,
        )->assertOk()->assertJsonPath('data.unread_count', 0);

        $otherRestaurantList = $this->getJson(
            "/api/v1/restaurants/{$otherRestaurant->id}/notifications",
            $headers,
        );
        $otherRestaurantList->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.transaction_id', 'TXN-OWNER-SCOPE-3');

        $this->getJson($restaurantNotifications, $this->actingAsUser($manager))
            ->assertForbidden();
        $this->getJson($restaurantNotifications, $this->actingAsUser($otherOwner))
            ->assertForbidden();
    }

    public function test_payment_review_does_not_apply_conflicting_concurrent_outcomes(): void
    {
        $owner = User::factory()->create();
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->active()->create();
        $this->addMembership($owner, $restaurant);
        $plan = SubscriptionPlan::factory()->create([
            'price' => 1500,
            'is_active' => true,
        ]);
        $paymentId = $this->submitPayment($owner, $restaurant, $plan, 'TXN-OWNER-RACE');

        $conflictingResponse = null;
        $interleaved = false;
        Restaurant::updating(function (Restaurant $updatedRestaurant) use (
            $restaurant,
            $paymentId,
            $admin,
            &$conflictingResponse,
            &$interleaved,
        ): void {
            if ($updatedRestaurant->id !== $restaurant->id || $interleaved) {
                return;
            }

            $interleaved = true;
            $conflictingResponse = $this->postJson(
                "/api/v1/platform/payments/{$paymentId}/reject",
                ['reason' => 'Concurrent rejection attempt.'],
                $this->actingAsUser($admin),
            );
        });

        $this->postJson(
            "/api/v1/platform/payments/{$paymentId}/verify",
            [],
            $this->actingAsUser($admin),
        )->assertOk();

        $this->assertNotNull($conflictingResponse);
        $this->assertSame(422, $conflictingResponse->status());
        $this->assertSame('verified', $restaurant->subscriptionPayments()->firstOrFail()->status->value);
        $this->assertSame(2, $owner->notifications()->count());
        $this->assertSame(
            0,
            $owner->notifications()->where('data->type', 'subscription_payment.rejected')->count(),
        );
    }

    public function test_owner_can_list_renewal_reminders_only_for_their_restaurant(): void
    {
        $owner = User::factory()->create();
        $otherOwner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create([
            'subscription_expires_at' => now()->addDays(7),
        ]);
        $otherRestaurant = Restaurant::factory()->active()->create([
            'subscription_expires_at' => now()->addDays(7),
        ]);
        $this->addMembership($owner, $restaurant);
        $this->addMembership($otherOwner, $otherRestaurant);

        $owner->notify(new SubscriptionRenewalReminder(
            $restaurant,
            7,
            $restaurant->id.':'.$restaurant->subscription_expires_at->format('Y-m-d').':7',
        ));
        $otherOwner->notify(new SubscriptionRenewalReminder(
            $otherRestaurant,
            7,
            $otherRestaurant->id.':'.$otherRestaurant->subscription_expires_at->format('Y-m-d').':7',
        ));

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/notifications",
            $this->actingAsUser($owner),
        )->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.type', 'subscription.renewal_reminder')
            ->assertJsonPath('data.items.0.days_remaining', 7)
            ->assertJsonPath('data.items.0.subscription_expires_at', $restaurant->subscription_expires_at->toIso8601String());

        $this->getJson(
            "/api/v1/restaurants/{$otherRestaurant->id}/notifications",
            $this->actingAsUser($owner),
        )->assertForbidden();
    }
}
