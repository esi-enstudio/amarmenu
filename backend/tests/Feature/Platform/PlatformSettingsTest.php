<?php

namespace Tests\Feature\Platform;

use App\Models\AuditLog;
use App\Models\PlatformSetting;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlatformSettingsTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_non_super_admin_cannot_view_or_update_platform_settings(): void
    {
        $user = User::factory()->create();
        $headers = $this->actingAsUser($user);

        $this->getJson('/api/v1/platform/settings', $headers)->assertStatus(403);
        $this->patchJson('/api/v1/platform/settings', [
            'bkash_number' => '01711111111',
        ], $headers)->assertStatus(403);

        $this->assertDatabaseCount('platform_settings', 0);
    }

    public function test_super_admin_can_view_and_update_payment_receiving_settings(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $this->getJson('/api/v1/platform/settings', $headers)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', null)
            ->assertJsonPath('data.nagad_number', null)
            ->assertJsonPath('data.bank_name', null)
            ->assertJsonPath('data.bank_account_name', null)
            ->assertJsonPath('data.bank_account_number', null)
            ->assertJsonPath('data.bank_branch', null)
            ->assertJsonPath('data.routing_number', null)
            ->assertJsonPath('data.payment_instructions', null)
            ->assertJsonPath('data.require_manual_approval', true)
            ->assertJsonPath('data.default_subscription_plan_id', null)
            ->assertJsonPath('data.default_currency', 'BDT')
            ->assertJsonPath('data.default_timezone', 'Asia/Dhaka')
            ->assertJsonPath('data.support_email', 'support@amarmenu.app');

        $payload = [
            'bkash_number' => '01711111111',
            'nagad_number' => '01822222222',
            'bank_name' => 'City Bank',
            'bank_account_name' => 'AmarMenu Ltd',
            'bank_account_number' => '1234567890',
            'bank_branch' => 'Gulshan',
            'routing_number' => '012345678',
            'payment_instructions' => 'Send the exact plan amount and submit the transaction ID.',
        ];

        $this->patchJson('/api/v1/platform/settings', $payload, $headers)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', '01711111111')
            ->assertJsonPath('data.nagad_number', '01822222222')
            ->assertJsonPath('data.bank_name', 'City Bank')
            ->assertJsonPath('data.bank_account_name', 'AmarMenu Ltd')
            ->assertJsonPath('data.bank_account_number', '1234567890')
            ->assertJsonPath('data.bank_branch', 'Gulshan')
            ->assertJsonPath('data.routing_number', '012345678')
            ->assertJsonPath('data.payment_instructions', 'Send the exact plan amount and submit the transaction ID.');

        $this->getJson('/api/v1/platform/settings', $headers)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', '01711111111')
            ->assertJsonPath('data.nagad_number', '01822222222')
            ->assertJsonPath('data.bank_name', 'City Bank')
            ->assertJsonPath('data.bank_account_name', 'AmarMenu Ltd')
            ->assertJsonPath('data.bank_account_number', '1234567890')
            ->assertJsonPath('data.bank_branch', 'Gulshan')
            ->assertJsonPath('data.routing_number', '012345678')
            ->assertJsonPath('data.payment_instructions', 'Send the exact plan amount and submit the transaction ID.');

        $setting = PlatformSetting::query()->firstOrFail();
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'platform_settings.updated',
            'entity_type' => PlatformSetting::class,
            'entity_id' => $setting->id,
        ]);
        $this->assertSame(1, AuditLog::query()->where('action', 'platform_settings.updated')->count());
    }

    public function test_super_admin_can_update_onboarding_defaults_and_support_email(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);
        $plan = SubscriptionPlan::factory()->create(['name' => 'Starter', 'is_active' => true]);

        $this->patchJson('/api/v1/platform/settings', [
            'require_manual_approval' => false,
            'default_subscription_plan_id' => $plan->id,
            'default_currency' => 'usd',
            'default_timezone' => 'Asia/Kolkata',
            'support_email' => 'help@example.com',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.require_manual_approval', false)
            ->assertJsonPath('data.default_subscription_plan_id', $plan->id)
            ->assertJsonPath('data.default_currency', 'USD')
            ->assertJsonPath('data.default_timezone', 'Asia/Kolkata')
            ->assertJsonPath('data.support_email', 'help@example.com');

        $this->getJson('/api/v1/public/platform-settings')
            ->assertOk()
            ->assertJsonPath('data.support_email', 'help@example.com')
            ->assertJsonMissingPath('data.bkash_number');
    }

    public function test_super_admin_cannot_save_invalid_onboarding_or_support_settings(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $this->patchJson('/api/v1/platform/settings', [
            'default_subscription_plan_id' => '00000000-0000-0000-0000-000000000000',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'default_subscription_plan_id');

        $this->patchJson('/api/v1/platform/settings', ['default_currency' => 'US'], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'default_currency');

        $this->patchJson('/api/v1/platform/settings', ['default_timezone' => 'Mars/Phobos'], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'default_timezone');

        $this->patchJson('/api/v1/platform/settings', ['support_email' => 'not-an-email'], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'support_email');
    }

    public function test_registration_uses_saved_platform_onboarding_defaults(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);
        $plan = SubscriptionPlan::factory()->create(['name' => 'Trial Plus', 'is_active' => true]);

        $this->patchJson('/api/v1/platform/settings', [
            'require_manual_approval' => false,
            'default_subscription_plan_id' => $plan->id,
            'default_currency' => 'USD',
            'default_timezone' => 'Asia/Kolkata',
        ], $headers)->assertOk();

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner-defaults@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Defaults Corner',
            'restaurant_slug' => 'defaults-corner',
        ])->assertCreated()
            ->assertJsonPath('data.restaurant.status', 'active')
            ->assertJsonPath('data.restaurant.timezone', 'Asia/Kolkata')
            ->assertJsonPath('data.restaurant.currency', 'USD')
            ->assertJsonPath('data.restaurant.subscription_plan_id', $plan->id);
    }

    public function test_super_admin_cannot_save_invalid_bkash_or_nagad_numbers(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        foreach (['0171234567', '017123456789', '01712abc789'] as $index => $number) {
            $this->patchJson('/api/v1/platform/settings', [
                'bkash_number' => $number,
            ], $headers)
                ->assertStatus(422)
                ->assertJsonPath('errors.0.field', 'bkash_number')
                ->assertJsonPath('errors.0.message', 'bKash number must be exactly 11 digits.');
        }

        $this->patchJson('/api/v1/platform/settings', [
            'nagad_number' => '0181234567',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'nagad_number')
            ->assertJsonPath('errors.0.message', 'Nagad number must be exactly 11 digits.');

        $this->patchJson('/api/v1/platform/settings', [
            'routing_number' => '01234abc',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'routing_number');
    }

    public function test_super_admin_can_clear_settings_with_whitespace(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        PlatformSetting::query()->create([
            'bkash_number' => '01711111111',
            'nagad_number' => '01822222222',
            'bank_name' => 'City Bank',
            'bank_account_name' => 'AmarMenu Ltd',
            'bank_account_number' => '1234567890',
            'bank_branch' => 'Gulshan',
            'routing_number' => '012345678',
            'payment_instructions' => 'Old instructions',
        ]);

        $this->patchJson('/api/v1/platform/settings', [
            'bkash_number' => '   ',
            'nagad_number' => '',
            'bank_name' => '  ',
            'bank_account_name' => '',
            'bank_account_number' => ' ',
            'bank_branch' => '',
            'routing_number' => ' ',
            'payment_instructions' => '   ',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', null)
            ->assertJsonPath('data.nagad_number', null)
            ->assertJsonPath('data.bank_name', null)
            ->assertJsonPath('data.bank_account_name', null)
            ->assertJsonPath('data.bank_account_number', null)
            ->assertJsonPath('data.bank_branch', null)
            ->assertJsonPath('data.routing_number', null)
            ->assertJsonPath('data.payment_instructions', null);
    }
}
