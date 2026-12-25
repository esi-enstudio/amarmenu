<?php

namespace Tests\Feature\Cache;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Support\Cache\CacheVersion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class SubscriptionAndAdminCacheTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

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

    public function test_platform_settings_and_subscription_accounts_are_cached_and_invalidate_immediately(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $adminHeaders = $this->actingAsUser($admin);

        $this->getJson('/api/v1/platform/settings', $adminHeaders)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', null);
        $this->assertTrue(Cache::has(CacheVersion::key('settings', 'current')));

        $this->patchJson('/api/v1/platform/settings', [
            'bkash_number' => '01711111111',
        ], $adminHeaders)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', '01711111111');

        $this->getJson('/api/v1/platform/settings', $adminHeaders)
            ->assertOk()
            ->assertJsonPath('data.bkash_number', '01711111111');

        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $plan = SubscriptionPlan::factory()->create(['name' => 'Starter', 'price' => 1000, 'is_active' => true]);
        $ownerHeaders = $this->actingAsUser($owner);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $ownerHeaders)
            ->assertOk()
            ->assertJsonPath('data.payment_accounts.bkash.account_number', '01711111111')
            ->assertJsonPath('data.plans.0.id', $plan->id);

        $planVersion = CacheVersion::version('plans:image_limits');
        $this->assertTrue(Cache::has(CacheVersion::key("restaurant:{$restaurant->id}:subscription", "show:{$planVersion}")));
        $this->assertTrue(Cache::has(CacheVersion::key('plans:image_limits', 'active_list')));
    }

    public function test_subscription_plan_changes_invalidate_immediately(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $starter = SubscriptionPlan::factory()->create(['name' => 'Starter', 'price' => 1000, 'is_active' => true, 'sort_order' => 1]);
        $headers = $this->actingAsUser($owner);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $headers)
            ->assertOk()
            ->assertJsonPath('data.plans.0.name', 'Starter');
        $this->assertTrue(Cache::has(CacheVersion::key('plans:image_limits', 'active_list')));
        $this->assertSame($starter->id, SubscriptionPlan::defaultActivePlanId());
        $this->assertTrue(Cache::has(CacheVersion::key('plans', 'default_active_id')));

        $starter->update(['name' => 'Starter Plus']);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $headers)
            ->assertOk()
            ->assertJsonPath('data.plans.0.name', 'Starter Plus');

        $starter->update(['is_active' => false]);
        $pro = SubscriptionPlan::factory()->create(['name' => 'Pro', 'price' => 2000, 'is_active' => true, 'sort_order' => 2]);

        $this->assertSame($pro->id, SubscriptionPlan::defaultActivePlanId());
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/subscription", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data.plans')
            ->assertJsonPath('data.plans.0.name', 'Pro');
    }

    public function test_admin_menu_lists_are_cached_and_invalidate_immediately(): void
    {
        [$owner, $restaurant] = $this->createOwnerWithRestaurant();
        $headers = $this->actingAsUser($owner);
        $category = MenuCategory::factory()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Mains',
        ]);
        $product = MenuProduct::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_category_id' => $category->id,
            'name' => 'Biriyani',
            'is_variable' => true,
        ]);
        $product->variants()->create(['name' => 'Half', 'price' => '160.00', 'sort_order' => 0]);
        $product->variants()->create(['name' => 'Full', 'price' => '250.00', 'sort_order' => 1]);
        $table = RestaurantTable::factory()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Window 1',
        ]);
        $scope = "restaurant:{$restaurant->id}:content";

        $categoryCacheKey = CacheVersion::key(
            $scope,
            'admin_categories_v2_'.hash('sha256', json_encode([20, null], JSON_THROW_ON_ERROR)),
        );
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Mains');
        $this->assertTrue(Cache::has($categoryCacheKey));
        $category->update(['name' => 'Main Dishes']);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Main Dishes');

        $extraCategory = MenuCategory::factory()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Drinks',
            'sort_order' => 5,
        ]);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data');
        $this->deleteJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-categories/{$extraCategory->id}",
            [],
            $headers,
        )->assertOk();
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $productListUrl = "/api/v1/restaurants/{$restaurant->id}/menu-products?per_page=10";
        $this->getJson($productListUrl, $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Biriyani');
        $productCacheKey = CacheVersion::key($scope, 'admin_products_v4_5a476befe4fb1073d4bd12ed6b3c78bbeb40a62f57257e771bc31ad1e51658c8');
        $this->assertTrue(Cache::has($productCacheKey));
        $cachedProducts = Cache::get($productCacheKey);
        $this->assertIsArray($cachedProducts['data'][0]['variants']);
        $this->assertCount(2, $cachedProducts['data'][0]['variants']);
        $product->update(['name' => 'Chicken Biriyani']);
        $this->getJson($productListUrl, $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Chicken Biriyani');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/tables", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Window 1');
        $this->assertTrue(Cache::has(CacheVersion::key($scope, 'admin_tables')));
        $table->update(['name' => 'Window 2']);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/tables", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Window 2');
    }

    public function test_platform_plans_index_reflects_restaurant_count_changes_immediately(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $headers = $this->actingAsUser($admin);

        $planId = $this->postJson('/api/v1/platform/plans', [
            'name' => 'Starter',
            'price' => 1000,
        ], $headers)->assertCreated()->json('data.id');

        $this->getJson('/api/v1/platform/plans', $headers)
            ->assertOk()
            ->assertJsonPath('data.0.id', $planId)
            ->assertJsonPath('data.0.restaurants_count', 0);
        $this->assertTrue(Cache::has(CacheVersion::key('plans:image_limits', 'admin_list')));

        Restaurant::factory()->active()->create(['subscription_plan_id' => $planId]);

        $this->getJson('/api/v1/platform/plans', $headers)
            ->assertOk()
            ->assertJsonPath('data.0.id', $planId)
            ->assertJsonPath('data.0.restaurants_count', 1);
    }
}
