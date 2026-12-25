<?php

namespace Tests\Feature\Platform;

use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlatformAuditLogTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_non_super_admin_cannot_view_audit_logs(): void
    {
        $user = User::factory()->create();

        $this->getJson('/api/v1/platform/audit-logs', $this->actingAsUser($user))->assertStatus(403);
    }

    public function test_super_admin_can_list_filter_and_paginate_audit_logs(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true, 'name' => 'Platform Admin']);
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Dhaka Bistro']);

        for ($i = 0; $i < 30; $i++) {
            AuditLog::create([
                'restaurant_id' => $i < 25 ? $restaurant->id : null,
                'user_id' => $admin->id,
                'action' => $i < 25 ? 'restaurant.approved' : 'menu_product.updated',
                'entity_type' => Restaurant::class,
                'entity_id' => $restaurant->id,
                'metadata' => ['index' => $i],
                'ip_address' => $i === 29 ? '103.108.12.44' : '127.0.0.1',
                'created_at' => now()->subMinutes(30 - $i),
            ]);
        }

        $headers = $this->actingAsUser($admin);

        $firstPage = $this->getJson('/api/v1/platform/audit-logs?per_page=25', $headers);
        $firstPage->assertOk()
            ->assertJsonCount(25, 'data')
            ->assertJsonPath('meta.per_page', 25)
            ->assertJsonPath('meta.has_more', true)
            ->assertJsonPath('data.0.action', 'menu_product.updated')
            ->assertJsonPath('data.0.actor.id', $admin->id)
            ->assertJsonPath('data.0.actor.name', 'Platform Admin');
        $nextCursor = $firstPage->json('meta.next_cursor');
        $this->assertIsString($nextCursor);

        $secondPage = $this->getJson(
            '/api/v1/platform/audit-logs?per_page=25&cursor='.urlencode($nextCursor),
            $headers,
        );
        $secondPage->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.has_more', false);
        $previousCursor = $secondPage->json('meta.prev_cursor');
        $this->assertIsString($previousCursor);

        $this->getJson(
            '/api/v1/platform/audit-logs?per_page=25&cursor='.urlencode($previousCursor),
            $headers,
        )->assertOk()->assertJsonCount(25, 'data')->assertJsonPath('data.0.action', 'menu_product.updated');

        $this->getJson('/api/v1/platform/audit-logs?cursor=malformed', $headers)
            ->assertOk()
            ->assertJsonPath('data.0.action', 'menu_product.updated');

        $this->getJson('/api/v1/platform/audit-logs?action=menu_product.updated', $headers)
            ->assertOk()
            ->assertJsonCount(5, 'data');

        $this->getJson('/api/v1/platform/audit-logs?q=103.108', $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.ip_address', '103.108.12.44');

        $this->getJson("/api/v1/platform/audit-logs?restaurant_id={$restaurant->id}", $headers)
            ->assertOk()
            ->assertJsonCount(25, 'data')
            ->assertJsonPath('data.0.restaurant.name', 'Dhaka Bistro');
    }
}
