<?php

namespace Tests\Feature\Platform;

use App\Models\AuditLog;
use App\Models\PlatformSetting;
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
            ->assertJsonPath('data.payment_instructions', null);

        $payload = [
            'bkash_number' => '01711111111',
            'nagad_number' => '01822222222',
            'bank_name' => 'City Bank',
            'bank_account_name' => 'AmarMenu Ltd',
            'bank_account_number' => '1234567890',
            'bank_branch' => 'Gulshan',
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
            ->assertJsonPath('data.payment_instructions', 'Send the exact plan amount and submit the transaction ID.');

        $this->getJson('/api/v1/platform/settings', $headers)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', '01711111111')
            ->assertJsonPath('data.nagad_number', '01822222222')
            ->assertJsonPath('data.bank_name', 'City Bank')
            ->assertJsonPath('data.bank_account_name', 'AmarMenu Ltd')
            ->assertJsonPath('data.bank_account_number', '1234567890')
            ->assertJsonPath('data.bank_branch', 'Gulshan')
            ->assertJsonPath('data.payment_instructions', 'Send the exact plan amount and submit the transaction ID.');

        $setting = PlatformSetting::query()->firstOrFail();
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'platform_settings.updated',
            'entity_type' => PlatformSetting::class,
            'entity_id' => $setting->id,
        ]);
        $this->assertSame(1, AuditLog::query()->where('action', 'platform_settings.updated')->count());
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
                ->assertJsonPath('errors.0.field', 'bkash_number');
        }

        $this->patchJson('/api/v1/platform/settings', [
            'nagad_number' => '0181234567',
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'nagad_number');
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
            'payment_instructions' => 'Old instructions',
        ]);

        $this->patchJson('/api/v1/platform/settings', [
            'bkash_number' => '   ',
            'nagad_number' => '',
            'bank_name' => '  ',
            'bank_account_name' => '',
            'bank_account_number' => ' ',
            'bank_branch' => '',
            'payment_instructions' => '   ',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', null)
            ->assertJsonPath('data.nagad_number', null)
            ->assertJsonPath('data.bank_name', null)
            ->assertJsonPath('data.bank_account_name', null)
            ->assertJsonPath('data.bank_account_number', null)
            ->assertJsonPath('data.bank_branch', null)
            ->assertJsonPath('data.payment_instructions', null);
    }
}
