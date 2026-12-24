<?php

namespace Tests\Feature\Platform;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SubscriptionLimitTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    private function ownerAndRestaurant(array $planLimits = []): array
    {
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(array_merge([
            'max_products' => null,
            'max_tables' => null,
            'max_staff' => null,
        ], $planLimits));
        $restaurant = Restaurant::factory()->active()->create([
            'subscription_plan_id' => $plan->id,
        ]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        return [$owner, $restaurant, $plan];
    }

    public function test_product_limit_blocks_a_second_product_and_null_is_unlimited(): void
    {
        [$owner, $restaurant, $plan] = $this->ownerAndRestaurant(['max_products' => 1]);
        $category = MenuCategory::factory()->create([
            'restaurant_id' => $restaurant->id,
        ]);
        MenuProduct::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_category_id' => $category->id,
        ]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products",
            ['menu_category_id' => $category->id, 'name' => 'Second product', 'price' => 100],
            $this->actingAsUser($owner),
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded')
            ->assertJsonPath('errors.0.field', 'name');

        $plan->update(['max_products' => null]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products",
            ['menu_category_id' => $category->id, 'name' => 'Unlimited product', 'price' => 100],
            $this->actingAsUser($owner),
        )->assertCreated();
    }

    public function test_table_limit_blocks_a_second_table(): void
    {
        [$owner, $restaurant] = $this->ownerAndRestaurant(['max_tables' => 1]);
        RestaurantTable::factory()->create(['restaurant_id' => $restaurant->id]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/tables",
            ['name' => 'Second table'],
            $this->actingAsUser($owner),
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded')
            ->assertJsonPath('errors.0.field', 'name');
    }

    public function test_staff_limit_blocks_create_and_activation_but_not_owners(): void
    {
        [$owner, $restaurant] = $this->ownerAndRestaurant(['max_staff' => 1]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => User::factory()->create()->id,
            'role' => MemberRole::Cashier,
            'status' => MemberStatus::Active,
        ]);
        $headers = $this->actingAsUser($owner);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/members",
            ['email' => 'second-cashier@example.com', 'role' => 'cashier'],
            $headers,
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded')
            ->assertJsonPath('errors.0.field', 'email');

        $inactiveUser = User::factory()->create();
        $inactiveMember = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $inactiveUser->id,
            'role' => MemberRole::Cashier,
            'status' => MemberStatus::Inactive,
        ]);

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/members/{$inactiveMember->id}",
            ['status' => MemberStatus::Active->value],
            $headers,
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded')
            ->assertJsonPath('errors.0.field', 'email');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/members",
            ['email' => 'second-owner@example.com', 'role' => 'owner'],
            $headers,
        )->assertCreated();
    }

    public function test_zero_limits_block_new_resources_but_not_existing_resource_updates(): void
    {
        [$owner, $restaurant, $plan] = $this->ownerAndRestaurant([
            'max_products' => null,
            'max_tables' => null,
            'max_staff' => null,
        ]);
        $category = MenuCategory::factory()->create(['restaurant_id' => $restaurant->id]);
        $product = MenuProduct::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_category_id' => $category->id,
        ]);
        $table = RestaurantTable::factory()->create(['restaurant_id' => $restaurant->id]);
        $staff = RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => User::factory()->create()->id,
            'role' => MemberRole::Cashier,
            'status' => MemberStatus::Active,
        ]);
        $headers = $this->actingAsUser($owner);

        $plan->update([
            'max_products' => 0,
            'max_tables' => 0,
            'max_staff' => 0,
        ]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products",
            ['menu_category_id' => $category->id, 'name' => 'Blocked product', 'price' => 100],
            $headers,
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/tables",
            ['name' => 'Blocked table'],
            $headers,
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/members",
            ['email' => 'blocked-staff@example.com', 'role' => 'cashier'],
            $headers,
        )->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'subscription_limit_exceeded');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product->id}",
            ['name' => 'Updated product'],
            $headers,
        )->assertOk();
        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}",
            ['name' => 'Updated table'],
            $headers,
        )->assertOk();
        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/members/{$staff->id}",
            ['role' => MemberRole::Manager->value],
            $headers,
        )->assertOk();
    }
}
