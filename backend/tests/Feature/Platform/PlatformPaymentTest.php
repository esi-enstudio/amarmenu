<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPayment;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlatformPaymentTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    private function createOwnerWithRestaurant(): array
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        return [$owner, $restaurant];
    }

    public function test_owner_can_view_subscription_and_submit_payment(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create([
            'name' => 'Premium',
            'price' => 1500,
            'is_active' => true,
        ]);
        SubscriptionPlan::factory()->create([
            'name' => 'Inactive',
            'price' => 500,
            'is_active' => false,
        ]);

        $headers = $this->actingAsUser($owner);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $headers)
            ->assertOk()
            ->assertJsonPath('data.plan', null)
            ->assertJsonCount(1, 'data.plans')
            ->assertJsonPath('data.plans.0.id', $plan->id)
            ->assertJsonCount(0, 'data.payments');

        $submit = $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
            'subscription_plan_id' => $plan->id,
            'method' => 'bkash',
            'amount' => 1500,
            'transaction_id' => 'TXN-0001',
            'sender_reference' => '01712345678',
            'notes' => 'Paid from owner number',
        ], $headers);

        $submit->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.method', 'bkash')
            ->assertJsonPath('data.transaction_id', 'TXN-0001')
            ->assertJsonPath('data.amount', '1500.00')
            ->assertJsonPath('data.restaurant.name', $restaurant->name)
            ->assertJsonPath('data.plan.id', $plan->id);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data.payments')
            ->assertJsonPath('data.payments.0.id', $submit->json('data.id'));

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
            'subscription_plan_id' => $plan->id,
            'method' => 'bkash',
            'amount' => 1500,
            'transaction_id' => 'TXN-0001',
            'sender_reference' => '01712345678',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'transaction_id');

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
            'subscription_plan_id' => $plan->id,
            'method' => 'cash',
            'amount' => 1500,
            'transaction_id' => 'TXN-0002',
            'sender_reference' => '01712345678',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'method');

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
            'subscription_plan_id' => SubscriptionPlan::query()->where('name', 'Inactive')->value('id'),
            'method' => 'nagad',
            'amount' => 500,
            'transaction_id' => 'TXN-0003',
            'sender_reference' => '01712345678',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'subscription_plan_id');

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'subscription_payment.submitted',
            'entity_id' => $submit->json('data.id'),
            'restaurant_id' => $restaurant->id,
        ]);
    }

    public function test_cashier_and_other_tenants_cannot_submit_subscription_payments(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create(['is_active' => true]);

        $cashier = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $cashier->id,
            'role' => MemberRole::Cashier,
            'status' => MemberStatus::Active,
        ]);

        $payload = [
            'subscription_plan_id' => $plan->id,
            'method' => 'nagad',
            'amount' => $plan->price,
            'transaction_id' => 'TXN-CASHIER',
            'sender_reference' => '01712345678',
        ];

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription/payments",
            $payload,
            $this->actingAsUser($cashier)
        )->assertStatus(403);

        [$otherOwner, $otherRestaurant] = $this->createOwnerWithRestaurant();
        $this->app['auth']->forgetGuards();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $this->actingAsUser($otherOwner)
        )->assertStatus(403);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription/payments",
            [...$payload, 'transaction_id' => 'TXN-OTHER'],
            $this->actingAsUser($otherOwner)
        )->assertStatus(403);

        $this->assertDatabaseMissing('subscription_payments', ['restaurant_id' => $restaurant->id]);
        $this->assertNotNull($owner);
        $this->assertNotNull($otherRestaurant);
    }

    public function test_non_super_admin_cannot_review_payments(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create(['is_active' => true]);
        $payment = SubscriptionPayment::factory()->create([
            'restaurant_id' => $restaurant->id,
            'subscription_plan_id' => $plan->id,
        ]);

        $headers = $this->actingAsUser($owner);
        $this->getJson('/api/v1/platform/payments', $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/payments/{$payment->id}/verify", [], $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/payments/{$payment->id}/reject", ['reason' => 'No'], $headers)->assertStatus(403);
    }

    public function test_super_admin_can_list_and_verify_payment_and_activate_plan(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $free = SubscriptionPlan::factory()->create(['name' => 'Free', 'price' => 0, 'billing_period' => 'monthly']);
        $premium = SubscriptionPlan::factory()->create(['name' => 'Premium', 'price' => 1500, 'billing_period' => 'monthly']);
        $restaurant->forceFill(['subscription_plan_id' => $free->id])->save();

        $payment = SubscriptionPayment::factory()->create([
            'restaurant_id' => $restaurant->id,
            'subscription_plan_id' => $premium->id,
            'amount' => 1500,
            'status' => 'pending',
        ]);
        $verified = SubscriptionPayment::factory()->create([
            'restaurant_id' => $restaurant->id,
            'subscription_plan_id' => $premium->id,
            'transaction_id' => 'TXN-OLD',
            'status' => 'verified',
        ]);

        $headers = $this->actingAsUser($admin);

        $list = $this->getJson('/api/v1/platform/payments?status=pending', $headers);
        $list->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $payment->id)
            ->assertJsonPath('data.0.restaurant.id', $restaurant->id)
            ->assertJsonPath('data.0.plan.id', $premium->id)
            ->assertJsonPath('meta.total', 1);

        $this->getJson('/api/v1/platform/payments?status=verified', $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $verified->id);

        $verify = $this->postJson("/api/v1/platform/payments/{$payment->id}/verify", [
            'notes' => 'Received in bank statement.',
        ], $headers);

        $verify->assertOk()
            ->assertJsonPath('data.status', 'verified')
            ->assertJsonPath('data.reviewer.id', $admin->id);

        $restaurant->refresh();
        $this->assertSame($premium->id, $restaurant->subscription_plan_id);
        $this->assertNotNull($restaurant->subscription_expires_at);
        $this->assertTrue($restaurant->subscription_expires_at->isFuture());

        $this->assertDatabaseHas('subscription_payments', [
            'id' => $payment->id,
            'status' => 'verified',
            'reviewed_by' => $admin->id,
        ]);
        $this->assertNotNull(SubscriptionPayment::query()->findOrFail($payment->id)->reviewed_at);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'subscription_payment.verified',
            'entity_id' => $payment->id,
            'restaurant_id' => $restaurant->id,
        ]);

        $this->postJson("/api/v1/platform/payments/{$payment->id}/verify", [], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_status_transition');
    }

    public function test_super_admin_can_reject_payment_with_a_reason(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create(['name' => 'Premium', 'price' => 1500]);
        $payment = SubscriptionPayment::factory()->create([
            'restaurant_id' => $restaurant->id,
            'subscription_plan_id' => $plan->id,
            'status' => 'pending',
        ]);

        $headers = $this->actingAsUser($admin);

        $this->postJson("/api/v1/platform/payments/{$payment->id}/reject", [], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'reason');

        $reject = $this->postJson("/api/v1/platform/payments/{$payment->id}/reject", [
            'reason' => 'Transaction ID does not match the statement.',
        ], $headers);

        $reject->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Transaction ID does not match the statement.');

        $this->assertNull($restaurant->fresh()?->subscription_plan_id);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'subscription_payment.rejected',
            'entity_id' => $payment->id,
        ]);

        $this->postJson("/api/v1/platform/payments/{$payment->id}/reject", [
            'reason' => 'Again',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_status_transition');

        $this->assertNotNull($owner);
    }
}
