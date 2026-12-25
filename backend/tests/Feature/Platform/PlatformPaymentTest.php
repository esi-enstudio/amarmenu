<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\SubscriptionPaymentStatus;
use App\Models\PlatformSetting;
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

    public function test_subscription_payment_history_is_cursor_paginated_ten_per_page(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create(['price' => 1500, 'is_active' => true]);
        $headers = $this->actingAsUser($owner);
        $base = now()->subHour();
        $payments = collect();

        for ($i = 0; $i < 25; $i++) {
            $payment = SubscriptionPayment::factory()->create([
                'restaurant_id' => $restaurant->id,
                'subscription_plan_id' => $plan->id,
                'transaction_id' => sprintf('TXN-PAGE-%02d', $i),
            ]);
            $payment->forceFill(['created_at' => $base->copy()->addMinutes($i)])->save();
            $payments->push($payment->fresh());
        }

        $otherPayment = SubscriptionPayment::factory()->create();
        $endpoint = "/api/v1/restaurants/{$restaurant->id}/subscription/payments";

        $first = $this->getJson($endpoint, $headers);
        $first->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.has_more', true)
            ->assertJsonPath('meta.prev_cursor', null)
            ->assertJsonPath('data.0.id', $payments->last()->id)
            ->assertJsonPath('data.9.id', $payments->get(15)->id);
        $this->assertNotContains($otherPayment->id, collect($first->json('data'))->pluck('id')->all());

        $nextCursor = $first->json('meta.next_cursor');
        $this->assertIsString($nextCursor);

        $second = $this->getJson("{$endpoint}?cursor={$nextCursor}", $headers);
        $second->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.has_more', true)
            ->assertJsonPath('data.0.id', $payments->get(14)->id)
            ->assertJsonPath('data.9.id', $payments->get(5)->id);
        $this->assertNotNull($second->json('meta.prev_cursor'));

        $last = $this->getJson("{$endpoint}?cursor={$second->json('meta.next_cursor')}", $headers);
        $last->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.has_more', false)
            ->assertJsonPath('meta.next_cursor', null)
            ->assertJsonPath('data.0.id', $payments->get(4)->id)
            ->assertJsonPath('data.4.id', $payments->get(0)->id);

        $this->getJson("{$endpoint}?cursor=not-a-valid-cursor", $headers)
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('data.0.id', $payments->last()->id);
    }

    public function test_super_admin_payment_listing_uses_cursor_pagination_with_stable_ordering(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->active()->create();
        $plan = SubscriptionPlan::factory()->create();
        $createdAt = now()->subHour();
        $payments = collect();

        for ($i = 0; $i < 25; $i++) {
            $payment = SubscriptionPayment::factory()->create([
                'restaurant_id' => $restaurant->id,
                'subscription_plan_id' => $plan->id,
                'transaction_id' => sprintf('TXN-ADMIN-CURSOR-%02d', $i),
                'status' => $i < 22 ? 'pending' : 'verified',
            ]);
            $payment->forceFill([
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
            ])->save();
            $payments->push($payment->fresh());
        }

        $expectedPendingIds = $payments
            ->filter(fn (SubscriptionPayment $payment): bool => $payment->status === SubscriptionPaymentStatus::Pending)
            ->pluck('id')
            ->sortDesc()
            ->values()
            ->all();
        $headers = $this->actingAsUser($admin);
        $endpoint = '/api/v1/platform/payments?status=pending&per_page=10';

        $first = $this->getJson($endpoint, $headers);
        $first->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.has_more', true)
            ->assertJsonPath('meta.prev_cursor', null)
            ->assertJsonMissingPath('meta.total');
        $this->assertSame(
            array_slice($expectedPendingIds, 0, 10),
            collect($first->json('data'))->pluck('id')->all(),
        );

        $nextCursor = (string) $first->json('meta.next_cursor');
        $this->assertNotSame('', $nextCursor);
        $second = $this->getJson(
            "{$endpoint}&cursor=".rawurlencode($nextCursor),
            $headers,
        );
        $second->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.has_more', true);
        $previousCursor = (string) $second->json('meta.prev_cursor');
        $this->assertNotSame('', $previousCursor);
        $this->assertSame(
            array_slice($expectedPendingIds, 10, 10),
            collect($second->json('data'))->pluck('id')->all(),
        );

        $previous = $this->getJson(
            "{$endpoint}&cursor=".rawurlencode($previousCursor),
            $headers,
        );
        $previous->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.prev_cursor', null);
        $this->assertSame(
            array_slice($expectedPendingIds, 0, 10),
            collect($previous->json('data'))->pluck('id')->all(),
        );

        $last = $this->getJson(
            "{$endpoint}&cursor=".rawurlencode((string) $second->json('meta.next_cursor')),
            $headers,
        );
        $last->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.has_more', false)
            ->assertJsonPath('meta.next_cursor', null);
        $this->assertSame(
            array_slice($expectedPendingIds, 20, 2),
            collect($last->json('data'))->pluck('id')->all(),
        );

        $malformed = $this->getJson("{$endpoint}&cursor=not-a-valid-cursor", $headers);
        $malformed->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('data.0.id', $expectedPendingIds[0]);

        $capped = $this->getJson('/api/v1/platform/payments?status=pending&per_page=1000', $headers);
        $capped->assertOk()
            ->assertJsonCount(22, 'data')
            ->assertJsonPath('meta.per_page', 100)
            ->assertJsonPath('meta.has_more', false);

        $counted = $this->getJson(
            '/api/v1/platform/payments?status=pending&per_page=1&include_total=true',
            $headers,
        );
        $counted->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 22);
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
            ->assertJsonMissingPath('data.payments');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", $headers)
            ->assertOk()
            ->assertJsonCount(0, 'data');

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

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $submit->json('data.id'));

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

    public function test_subscription_response_includes_configured_payment_accounts(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        PlatformSetting::query()->create([
            'bkash_number' => '01711111111',
            'nagad_number' => '01822222222',
            'bank_name' => 'City Bank',
            'bank_account_name' => 'AmarMenu Ltd',
            'bank_account_number' => '1234567890',
            'bank_branch' => 'Gulshan',
            'routing_number' => '012345678',
            'payment_instructions' => 'Send the exact plan amount.',
        ]);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $this->actingAsUser($owner)
        )
            ->assertOk()
            ->assertJsonPath('data.payment_accounts.bkash.account_number', '01711111111')
            ->assertJsonPath('data.payment_accounts.nagad.account_number', '01822222222')
            ->assertJsonPath('data.payment_accounts.bank_transfer.bank_name', 'City Bank')
            ->assertJsonPath('data.payment_accounts.bank_transfer.account_name', 'AmarMenu Ltd')
            ->assertJsonPath('data.payment_accounts.bank_transfer.account_number', '1234567890')
            ->assertJsonPath('data.payment_accounts.bank_transfer.branch', 'Gulshan')
            ->assertJsonPath('data.payment_accounts.bank_transfer.routing_number', '012345678')
            ->assertJsonPath('data.payment_accounts.payment_instructions', 'Send the exact plan amount.');
    }

    public function test_subscription_response_returns_missing_payment_accounts_as_null(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $this->actingAsUser($owner)
        )
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'payment_accounts' => [
                        'bkash',
                        'nagad',
                        'bank_transfer',
                        'payment_instructions',
                    ],
                ],
            ])
            ->assertJsonPath('data.payment_accounts.bkash', null)
            ->assertJsonPath('data.payment_accounts.nagad', null)
            ->assertJsonPath('data.payment_accounts.bank_transfer', null)
            ->assertJsonPath('data.payment_accounts.payment_instructions', null);
    }

    public function test_payment_amount_is_verified_against_plan_and_stored_from_plan(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create([
            'name' => 'Premium',
            'price' => 1500,
            'currency' => 'BDT',
            'is_active' => true,
        ]);
        $headers = $this->actingAsUser($owner);

        foreach ([1499, 1500.01, 1500.001] as $index => $amount) {
            $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
                'subscription_plan_id' => $plan->id,
                'method' => 'bkash',
                'amount' => $amount,
                'transaction_id' => "TXN-TAMPER-{$index}",
                'sender_reference' => '01712345678',
            ], $headers)
                ->assertStatus(422)
                ->assertJsonPath('errors.0.field', 'amount');
        }

        $this->assertDatabaseCount('subscription_payments', 0);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
            'subscription_plan_id' => $plan->id,
            'method' => 'bkash',
            'amount' => '1500.00',
            'transaction_id' => 'TXN-VALID',
            'sender_reference' => '01712345678',
        ], $headers)
            ->assertCreated()
            ->assertJsonPath('data.amount', '1500.00')
            ->assertJsonPath('data.currency', 'BDT');

        $this->assertDatabaseHas('subscription_payments', [
            'restaurant_id' => $restaurant->id,
            'transaction_id' => 'TXN-VALID',
            'amount' => 1500,
            'currency' => 'BDT',
        ]);
    }

    public function test_sender_number_must_be_exactly_11_digits(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create([
            'name' => 'Premium',
            'price' => 1500,
            'currency' => 'BDT',
            'is_active' => true,
        ]);
        $headers = $this->actingAsUser($owner);

        foreach (['0171234567', '017123456789', '0171234567a', '01712-345678', ''] as $index => $senderReference) {
            $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
                'subscription_plan_id' => $plan->id,
                'method' => 'bkash',
                'amount' => 1500,
                'transaction_id' => "TXN-SENDER-{$index}",
                'sender_reference' => $senderReference,
            ], $headers)
                ->assertStatus(422)
                ->assertJsonPath('errors.0.field', 'sender_reference');
        }

        $this->assertDatabaseCount('subscription_payments', 0);

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/subscription/payments", [
            'subscription_plan_id' => $plan->id,
            'method' => 'bkash',
            'amount' => 1500,
            'transaction_id' => 'TXN-SENDER-VALID',
            'sender_reference' => '01911626293',
        ], $headers)
            ->assertCreated()
            ->assertJsonPath('data.sender_reference', '01911626293');
    }

    public function test_cashier_and_other_tenants_cannot_submit_subscription_payments(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create(['price' => 1500, 'is_active' => true]);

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

        $this->app['auth']->forgetGuards();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $this->actingAsUser($cashier)
        )->assertOk()->assertJsonPath('data.payment_accounts', null);

        $this->app['auth']->forgetGuards();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription/payments",
            $this->actingAsUser($cashier)
        )->assertStatus(403);

        [$otherOwner, $otherRestaurant] = $this->createOwnerWithRestaurant();
        $this->app['auth']->forgetGuards();
        $this->app['auth']->forgetGuards();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $this->actingAsUser($otherOwner)
        )->assertStatus(403);
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription/payments",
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
            ->assertJsonPath('meta.per_page', 20)
            ->assertJsonPath('meta.has_more', false)
            ->assertJsonPath('meta.next_cursor', null);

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
