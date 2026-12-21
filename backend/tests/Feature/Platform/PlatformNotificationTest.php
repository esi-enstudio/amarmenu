<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Notifications\NewRestaurantRegistered;
use App\Notifications\SubscriptionPaymentSubmitted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class PlatformNotificationTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    private function registerRestaurant(
        string $email = 'owner@example.com',
        string $phone = '01700000000',
        string $slug = 'food-corner',
        string $name = 'Food Corner',
    ): void {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => $email,
            'phone' => $phone,
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => $name,
            'restaurant_slug' => $slug,
        ])->assertCreated();
    }

    public function test_registration_notifies_every_super_admin_only(): void
    {
        $adminA = User::factory()->create(['is_super_admin' => true]);
        $adminB = User::factory()->create(['is_super_admin' => true]);
        $regular = User::factory()->create(['is_super_admin' => false]);

        $this->registerRestaurant();

        $this->assertSame(1, $adminA->notifications()->count());
        $this->assertSame(1, $adminB->notifications()->count());
        $this->assertSame(0, $regular->notifications()->count());

        $notification = $adminA->notifications()->firstOrFail();
        $this->assertSame(NewRestaurantRegistered::class, $notification->type);
        $this->assertSame('restaurant.registered', $notification->data['type']);
        $this->assertSame('Food Corner', $notification->data['restaurant_name']);
        $this->assertSame('food-corner', $notification->data['restaurant_slug']);
        $this->assertSame('owner@example.com', $notification->data['owner_email']);
        $this->assertSame('01700000000', $notification->data['owner_phone']);
        $this->assertNotEmpty($notification->data['restaurant_id']);
    }

    public function test_payment_submission_notifies_every_super_admin_only(): void
    {
        $adminA = User::factory()->create(['is_super_admin' => true]);
        $adminB = User::factory()->create(['is_super_admin' => true]);
        $regular = User::factory()->create(['is_super_admin' => false]);
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Spice House']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $plan = SubscriptionPlan::factory()->create([
            'name' => 'Premium',
            'price' => 1500,
            'currency' => 'BDT',
            'is_active' => true,
        ]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription/payments",
            [
                'subscription_plan_id' => $plan->id,
                'method' => 'bkash',
                'amount' => 1500,
                'transaction_id' => 'TXN-NOTIFY-1',
                'sender_reference' => '01712345678',
            ],
            $this->actingAsUser($owner)
        )->assertCreated();

        $this->assertSame(1, $adminA->notifications()->count());
        $this->assertSame(1, $adminB->notifications()->count());
        $this->assertSame(0, $regular->notifications()->count());

        $notification = $adminA->notifications()->firstOrFail();
        $this->assertSame(SubscriptionPaymentSubmitted::class, $notification->type);
        $this->assertSame('subscription_payment.submitted', $notification->data['type']);
        $this->assertSame('Spice House', $notification->data['restaurant_name']);
        $this->assertSame('Premium', $notification->data['plan_name']);
        $this->assertSame('1500.00', $notification->data['amount']);
        $this->assertSame('bkash', $notification->data['method']);
        $this->assertSame('TXN-NOTIFY-1', $notification->data['transaction_id']);
        $this->assertNotEmpty($notification->data['payment_id']);

        $this->app['auth']->forgetGuards();

        $this->getJson('/api/v1/platform/notifications', $this->actingAsUser($adminA))
            ->assertOk()
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.type', 'subscription_payment.submitted')
            ->assertJsonPath('data.items.0.restaurant_name', 'Spice House')
            ->assertJsonPath('data.items.0.plan_name', 'Premium')
            ->assertJsonPath('data.items.0.amount', '1500.00')
            ->assertJsonPath('data.items.0.currency', 'BDT')
            ->assertJsonPath('data.items.0.method', 'bkash')
            ->assertJsonPath('data.items.0.transaction_id', 'TXN-NOTIFY-1');
    }

    public function test_super_admin_can_list_notifications_with_unread_count(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $this->registerRestaurant();

        $this->getJson('/api/v1/platform/notifications', $this->actingAsUser($admin))
            ->assertOk()
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.type', 'restaurant.registered')
            ->assertJsonPath('data.items.0.restaurant_name', 'Food Corner')
            ->assertJsonPath('data.items.0.restaurant_slug', 'food-corner')
            ->assertJsonPath('data.items.0.owner_name', 'Owner Name')
            ->assertJsonPath('data.items.0.read_at', null)
            ->assertJsonPath('meta.unread_count', 1);
    }

    public function test_non_super_admin_cannot_access_platform_notifications(): void
    {
        $user = User::factory()->create(['is_super_admin' => false]);
        $headers = $this->actingAsUser($user);
        $notificationId = (string) Str::uuid();

        $this->getJson('/api/v1/platform/notifications', $headers)->assertStatus(403);
        $this->postJson('/api/v1/platform/notifications/read-all', [], $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/notifications/{$notificationId}/read", [], $headers)->assertStatus(403);
    }

    public function test_super_admin_can_mark_notification_read_and_mark_all_read(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $otherAdmin = User::factory()->create(['is_super_admin' => true]);
        $this->registerRestaurant();

        $headers = $this->actingAsUser($admin);
        $items = $this->getJson('/api/v1/platform/notifications', $headers)->json('data.items');
        $notificationId = $items[0]['id'];

        $readResponse = $this->postJson("/api/v1/platform/notifications/{$notificationId}/read", [], $headers)
            ->assertOk()
            ->assertJsonPath('data.unread_count', 0);

        $this->assertNotNull($readResponse->json('data.notification.read_at'));
        $this->assertNotNull($admin->notifications()->whereKey($notificationId)->firstOrFail()->read_at);
        $this->assertNull($otherAdmin->notifications()->firstOrFail()->read_at);

        $this->registerRestaurant(
            email: 'second@example.com',
            phone: '01800000000',
            slug: 'second-corner',
            name: 'Second Corner',
        );

        $this->postJson('/api/v1/platform/notifications/read-all', [], $headers)
            ->assertOk()
            ->assertJsonPath('data.unread_count', 0);

        $this->assertSame(0, $admin->unreadNotifications()->count());
        $this->assertSame(2, $otherAdmin->unreadNotifications()->count());
    }

    public function test_super_admin_cannot_mark_another_users_notification_read(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $otherAdmin = User::factory()->create(['is_super_admin' => true]);
        $this->registerRestaurant();

        $otherNotificationId = $otherAdmin->notifications()->firstOrFail()->id;

        $this->postJson(
            "/api/v1/platform/notifications/{$otherNotificationId}/read",
            [],
            $this->actingAsUser($admin),
        )->assertNotFound();

        $this->assertNull($otherAdmin->notifications()->whereKey($otherNotificationId)->firstOrFail()->read_at);
    }
}
