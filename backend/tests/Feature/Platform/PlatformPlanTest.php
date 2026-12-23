<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlatformPlanTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_non_super_admin_cannot_manage_plans(): void
    {
        $user = User::factory()->create();

        $this->getJson('/api/v1/platform/plans', $this->actingAsUser($user))->assertStatus(403);
        $this->postJson('/api/v1/platform/plans', [
            'name' => 'Starter',
            'price' => 100,
        ], $this->actingAsUser($user))->assertStatus(403);
    }

    public function test_super_admin_can_create_list_update_and_delete_plans(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $freeResponse = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Free',
            'description' => 'Get started',
            'price' => 0,
            'billing_period' => 'monthly',
            'max_products' => 10,
            'max_tables' => 1,
            'max_staff' => 1,
            'max_images_per_product' => 1,
            'features' => ['Basic order dashboard', 'QR table ordering'],
            'is_active' => true,
            'sort_order' => 1,
        ], $headers);

        $freeResponse->assertCreated()
            ->assertJsonPath('data.name', 'Free')
            ->assertJsonPath('data.slug', 'free')
            ->assertJsonPath('data.price', '0.00')
            ->assertJsonPath('data.max_images_per_product', 1)
            ->assertJsonPath('data.features.0', 'Basic order dashboard')
            ->assertJsonPath('data.restaurants_count', 0);

        $freeId = $freeResponse->json('data.id');

        $premiumResponse = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Premium',
            'slug' => 'premium',
            'price' => 1500,
            'billing_period' => 'monthly',
            'max_products' => null,
            'max_images_per_product' => 5,
            'features' => ['Unlimited products', 'Reports'],
            'is_active' => true,
            'sort_order' => 2,
        ], $headers);

        $premiumResponse->assertCreated()
            ->assertJsonPath('data.slug', 'premium')
            ->assertJsonPath('data.price', '1500.00')
            ->assertJsonPath('data.max_images_per_product', 5);

        $plan = SubscriptionPlan::query()->findOrFail($freeId);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);

        $this->getJson('/api/v1/platform/plans', $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $freeId)
            ->assertJsonPath('data.0.restaurants_count', 1)
            ->assertJsonPath('data.1.name', 'Premium');

        $this->patchJson("/api/v1/platform/plans/{$premiumResponse->json('data.id')}", [
            'name' => 'Premium Plus',
            'price' => 2000,
            'is_active' => false,
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.name', 'Premium Plus')
            ->assertJsonPath('data.price', '2000.00')
            ->assertJsonPath('data.is_active', false);

        $duplicate = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Another Free',
            'slug' => 'free',
            'price' => 0,
        ], $headers);
        $duplicate->assertStatus(422)->assertJsonPath('errors.0.field', 'slug');

        $this->deleteJson("/api/v1/platform/plans/{$freeId}", [], $headers)
            ->assertStatus(409)
            ->assertJsonPath('errors.0.code', 'plan_in_use');
        $this->assertDatabaseHas('subscription_plans', ['id' => $freeId]);

        $unusedId = $premiumResponse->json('data.id');
        $this->deleteJson("/api/v1/platform/plans/{$unusedId}", [], $headers)
            ->assertOk()
            ->assertJsonPath('data.deleted', true);
        $this->assertDatabaseMissing('subscription_plans', ['id' => $unusedId]);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'subscription_plan.created',
            'entity_id' => $freeId,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'subscription_plan.updated',
            'entity_id' => $unusedId,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'subscription_plan.deleted',
            'entity_id' => $unusedId,
        ]);
        $this->assertSame(0, AuditLog::query()->where('action', 'subscription_plan.invalid')->count());
        $this->assertNotNull($restaurant->fresh()?->subscription_plan_id);
    }

    public function test_registration_assigns_the_default_active_plan(): void
    {
        $free = SubscriptionPlan::factory()->create([
            'name' => 'Free',
            'slug' => 'free',
            'price' => 0,
            'is_active' => true,
            'sort_order' => 1,
        ]);
        SubscriptionPlan::factory()->create([
            'name' => 'Premium',
            'slug' => 'premium',
            'price' => 1500,
            'is_active' => true,
            'sort_order' => 2,
        ]);
        SubscriptionPlan::factory()->create([
            'name' => 'Archived',
            'slug' => 'archived',
            'price' => 500,
            'is_active' => false,
            'sort_order' => 0,
        ]);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
            'restaurant_slug' => 'food-corner',
        ])->assertCreated();

        $restaurant = Restaurant::query()->where('slug', 'food-corner')->firstOrFail();
        $this->assertSame($free->id, $restaurant->subscription_plan_id);
        $this->assertNull($restaurant->subscription_expires_at);
    }

    public function test_plan_image_limit_changes_invalidate_the_restaurant_subscription_cache(): void
    {
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(['max_images_per_product' => 1]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $ownerHeaders = $this->actingAsUser($owner);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $ownerHeaders,
        )
            ->assertOk()
            ->assertJsonPath('data.plan.max_images_per_product', 1);

        $plan->update(['max_images_per_product' => 5]);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/subscription",
            $ownerHeaders,
        )
            ->assertOk()
            ->assertJsonPath('data.plan.max_images_per_product', 5);
    }

    public function test_plan_image_limit_accepts_values_above_five(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $created = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Gallery Plus',
            'price' => 500,
            'max_images_per_product' => 12,
        ], $headers);

        $created->assertCreated()
            ->assertJsonPath('data.max_images_per_product', 12);

        $planId = $created->json('data.id');

        $this->patchJson("/api/v1/platform/plans/{$planId}", [
            'max_images_per_product' => 30,
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.max_images_per_product', 30);

        $this->postJson('/api/v1/platform/plans', [
            'name' => 'Zero Images',
            'price' => 100,
            'max_images_per_product' => 0,
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'max_images_per_product');
    }

    public function test_platform_admin_can_manage_plan_feature_flags(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $default = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Default Flags',
            'price' => 200,
        ], $headers);

        $default->assertCreated()
            ->assertJsonPath('data.feature_flags.variable_products', true)
            ->assertJsonPath('data.feature_flags.product_gallery', true);

        $created = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Flags Plan',
            'price' => 300,
            'feature_flags' => [
                'variable_products' => true,
                'product_gallery' => false,
            ],
        ], $headers);

        $created->assertCreated()
            ->assertJsonPath('data.feature_flags.variable_products', true)
            ->assertJsonPath('data.feature_flags.product_gallery', false);

        $planId = $created->json('data.id');

        $this->patchJson("/api/v1/platform/plans/{$planId}", [
            'feature_flags' => [
                'variable_products' => false,
                'product_gallery' => true,
            ],
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.feature_flags.variable_products', false)
            ->assertJsonPath('data.feature_flags.product_gallery', true);

        $this->postJson('/api/v1/platform/plans', [
            'name' => 'Unknown Flag',
            'price' => 400,
            'feature_flags' => ['unknown_feature' => true],
        ], $headers)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.field', 'feature_flags');
    }
}
