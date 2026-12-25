<?php

namespace Tests\Feature\Menu;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\MenuProductImage;
use App\Models\MenuProductReview;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MenuManagementTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_owner_can_manage_categories_and_products_for_own_restaurant(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);

        $headers = $this->actingAsUser($owner);

        $cat = $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", [
            'name' => 'Starters',
            'description' => 'Light bites',
            'sort_order' => 1,
        ], $headers)->assertStatus(201)->json('data');

        $this->assertSame('Starters', $cat['name']);

        $productRes = $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $cat['id'],
            'name' => 'Spring Roll',
            'description' => 'Crispy',
            'price' => 120.50,
            'is_available' => true,
            'sort_order' => 1,
            'image' => UploadedFile::fake()->image('roll.jpg'),
        ], $headers)->assertStatus(201);

        $product = $productRes->json('data');
        $this->assertSame($cat['id'], $product['menu_category_id']);
        $this->assertNotNull($product['image_path']);
        $this->assertCount(1, $product['images']);
        $this->assertTrue($product['images'][0]['is_primary']);
        Storage::disk('public')->assertExists($product['image_path']);

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}", [
            'name' => 'Veg Spring Roll',
            'price' => 130,
        ], $headers)->assertOk()->assertJsonPath('data.name', 'Veg Spring Roll');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Starters');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-products", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Veg Spring Roll');
    }

    public function test_owner_product_list_includes_average_rating_and_review_count(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $rated = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create(['name' => 'Rated Dish']);
        $unrated = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create(['name' => 'Unrated Dish']);
        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $rated->id,
            'rating' => 5,
        ]);
        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $rated->id,
            'rating' => 4,
        ]);
        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $rated->id,
            'rating' => 4,
        ]);

        $products = collect(
            $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-products", $this->actingAsUser($owner))
                ->assertOk()
                ->json('data'),
        )->keyBy('name');

        $this->assertEquals(4.3, $products['Rated Dish']['rating_average']);
        $this->assertSame(3, $products['Rated Dish']['rating_count']);
        $this->assertNull($products['Unrated Dish']['rating_average']);
        $this->assertSame(0, $products['Unrated Dish']['rating_count']);
        $this->assertNotNull($unrated);
    }

    public function test_owner_product_list_uses_cursor_pagination_filters_and_tenant_scope(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $otherCategory = MenuCategory::factory()->for($restaurant)->create();

        for ($index = 1; $index <= 12; $index++) {
            MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
                'name' => sprintf('Dish %02d', $index),
                'sort_order' => $index,
            ]);
        }
        $otherProduct = MenuProduct::factory()->for($restaurant)->for($otherCategory, 'category')->create([
            'name' => 'Other category dish',
            'sort_order' => 13,
        ]);
        $headers = $this->actingAsUser($owner);
        $path = "/api/v1/restaurants/{$restaurant->id}/menu-products";
        $firstPage = $this->getJson("{$path}?per_page=10", $headers)
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('data.0.name', 'Dish 01')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.has_more', true);
        $nextCursor = $firstPage->json('meta.next_cursor');

        $secondPage = $this->getJson("{$path}?per_page=10&cursor=".urlencode($nextCursor), $headers)
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.name', 'Dish 11')
            ->assertJsonPath('meta.has_more', false);
        $previousCursor = $secondPage->json('meta.prev_cursor');

        $this->getJson("{$path}?per_page=10&cursor=".urlencode($previousCursor), $headers)
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('data.0.name', 'Dish 01');
        $this->getJson("{$path}?per_page=100", $headers)
            ->assertOk()
            ->assertJsonPath('meta.per_page', 50)
            ->assertJsonCount(13, 'data');
        $this->getJson("{$path}?cursor=invalid-cursor", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Dish 01');
        $this->getJson("{$path}?menu_category_id={$otherCategory->id}", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Other category dish');
        $this->getJson("{$path}?q=dish%2011", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Dish 11');
        $this->getJson("{$path}?menu_category_id=invalid-id", $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'menu_category_id');

        $this->getJson("{$path}/summary", $headers)
            ->assertOk()
            ->assertJsonPath('data.product_count', 13)
            ->assertJsonPath('data.max_sort_order', 13)
            ->assertJsonPath("data.category_counts.{$otherCategory->id}", 1);
        $this->getJson("{$path}/{$otherProduct->id}", $headers)
            ->assertOk()
            ->assertJsonPath('data.name', 'Other category dish');

        $otherRestaurant = Restaurant::factory()->active()->create();
        $this->getJson("/api/v1/restaurants/{$otherRestaurant->id}/menu-products", $headers)
            ->assertForbidden();
    }

    public function test_owner_category_list_uses_cursor_pagination_summary_and_tenant_scope(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $otherRestaurant = Restaurant::factory()->active()->create();
        MenuCategory::factory()->create([
            'restaurant_id' => $otherRestaurant->id,
            'name' => 'Foreign Category',
            'sort_order' => 0,
        ]);
        foreach (range(1, 5) as $index) {
            MenuCategory::factory()->create([
                'restaurant_id' => $restaurant->id,
                'name' => sprintf('Category %02d', $index),
                'sort_order' => $index,
            ]);
        }

        $headers = $this->actingAsUser($owner);
        $path = "/api/v1/restaurants/{$restaurant->id}/menu-categories";
        $first = $this->getJson("{$path}?per_page=2", $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Category 01')
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.has_more', true);
        $next = $first->json('meta.next_cursor');
        $this->assertIsString($next);

        $second = $this->getJson("{$path}?per_page=2&cursor=".urlencode($next), $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Category 03')
            ->assertJsonPath('meta.has_more', true);
        $previous = $second->json('meta.prev_cursor');
        $this->assertIsString($previous);

        $this->getJson("{$path}?per_page=2&cursor=".urlencode($previous), $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Category 01');
        $this->getJson("{$path}?per_page=2&cursor=malformed", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Category 01');
        $this->getJson("{$path}?per_page=100", $headers)
            ->assertOk()
            ->assertJsonPath('meta.per_page', 100)
            ->assertJsonCount(5, 'data');

        $this->getJson("{$path}/summary", $headers)
            ->assertOk()
            ->assertJsonPath('data.category_count', 5)
            ->assertJsonPath('data.max_sort_order', 5);

        $this->getJson("/api/v1/restaurants/{$otherRestaurant->id}/menu-categories", $headers)
            ->assertForbidden();
    }

    public function test_owner_can_read_paginated_reviews_for_their_product_only(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create();
        $otherProduct = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create();

        for ($index = 0; $index < 12; $index++) {
            MenuProductReview::factory()->create([
                'restaurant_id' => $restaurant->id,
                'menu_product_id' => $product->id,
                'reviewer_name' => "Reviewer {$index}",
                'created_at' => now()->subMinutes($index),
            ]);
        }
        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $otherProduct->id,
            'reviewer_name' => 'Other product reviewer',
        ]);

        $headers = $this->actingAsUser($owner);
        $path = "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product->id}/reviews";
        $firstPage = $this->getJson("{$path}?per_page=10", $headers)
            ->assertOk()
            ->assertJsonPath('data.0.reviewer_name', 'Reviewer 0')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.has_more', true);
        $cursor = $firstPage->json('meta.next_cursor');

        $this->getJson("{$path}?per_page=10&cursor=".urlencode($cursor), $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.reviewer_name', 'Reviewer 10')
            ->assertJsonPath('data.1.reviewer_name', 'Reviewer 11')
            ->assertJsonPath('meta.has_more', false);

        $unrelatedProduct = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $otherCategory = MenuCategory::factory()->for($otherRestaurant)->create();
        $foreignProduct = MenuProduct::factory()->for($otherRestaurant)->for($otherCategory, 'category')->create();

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$unrelatedProduct->id}/reviews", $headers)
            ->assertOk()
            ->assertJsonCount(0, 'data');
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$foreignProduct->id}/reviews", $headers)
            ->assertNotFound();
    }

    public function test_owner_can_create_update_and_disable_product_sizes(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $headers = $this->actingAsUser($owner);

        $product = $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Pepperoni pizza',
            'is_variable' => true,
            'variants' => [
                ['name' => 'Small', 'price' => '320.00'],
                ['name' => 'Large', 'price' => '520.00'],
            ],
        ], $headers)
            ->assertCreated()
            ->assertJsonPath('data.is_variable', true)
            ->assertJsonPath('data.price', '320.00')
            ->assertJsonPath('data.variants.0.name', 'Small')
            ->assertJsonPath('data.variants.1.price', '520.00')
            ->json('data');

        $smallVariantId = $product['variants'][0]['id'];
        $largeVariantId = $product['variants'][1]['id'];

        $updated = $this->patchJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}", [
            'is_variable' => true,
            'variants' => [
                ['id' => $smallVariantId, 'name' => 'Personal', 'price' => '350.00'],
                ['id' => $largeVariantId, 'name' => 'Family', 'price' => '575.00'],
            ],
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.price', '350.00')
            ->assertJsonPath('data.variants.0.id', $smallVariantId)
            ->assertJsonPath('data.variants.0.name', 'Personal')
            ->assertJsonPath('data.variants.1.id', $largeVariantId)
            ->json('data');

        $this->assertCount(2, $updated['variants']);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/menu-products", $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data.0.variants')
            ->assertJsonPath('data.0.variants.0.name', 'Personal')
            ->assertJsonPath('data.0.variants.1.name', 'Family');

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}", [
            'is_variable' => false,
            'price' => '400.00',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.is_variable', false)
            ->assertJsonCount(0, 'data.variants');

        $this->assertDatabaseCount('menu_product_variants', 0);
    }

    public function test_variable_product_requires_at_least_two_sizes(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Personal pizza',
            'is_variable' => true,
            'variants' => [['name' => 'Small', 'price' => '320.00']],
        ], $this->actingAsUser($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'variants');

        $this->assertDatabaseMissing('menu_products', ['name' => 'Personal pizza']);
    }

    public function test_uploaded_product_images_are_resized_and_compressed_to_jpeg(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $product = $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Large photo dish',
            'price' => '200',
            'image' => UploadedFile::fake()->image('large-dish.png', 2400, 1800),
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->json('data');

        $path = $product['image_path'];
        $this->assertStringEndsWith('.jpg', $path);
        Storage::disk('public')->assertExists($path);

        $stored = Storage::disk('public')->get($path);
        $this->assertIsString($stored);
        $info = getimagesizefromstring((string) $stored);
        $this->assertIsArray($info);
        $this->assertSame(IMAGETYPE_JPEG, $info[2]);
        $this->assertSame(1600, $info[0]);
        $this->assertSame(1200, $info[1]);
    }

    public function test_product_creation_rejects_a_currency_that_differs_from_its_restaurant(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'USD Dish',
            'price' => '10.00',
            'currency' => 'USD',
        ], $this->actingAsUser($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'currency');

        $this->assertDatabaseMissing('menu_products', [
            'restaurant_id' => $restaurant->id,
            'name' => 'USD Dish',
        ]);
    }

    public function test_product_creation_rejects_multiple_images_when_the_plan_allows_one(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Two-image dish',
            'price' => '200',
            'images' => [
                UploadedFile::fake()->image('dish-front.jpg', 10, 10),
                UploadedFile::fake()->image('dish-side.jpg', 12, 12),
            ],
        ], $this->actingAsUser($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'image_limit_exceeded')
            ->assertJsonPath('errors.0.field', 'images');

        $this->assertDatabaseMissing('menu_products', [
            'restaurant_id' => $restaurant->id,
            'name' => 'Two-image dish',
        ]);
    }

    public function test_premium_plan_allows_multiple_product_images_and_update_removes_selected_images(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(['max_images_per_product' => 2]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $headers = $this->actingAsUser($owner);

        $product = $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Gallery dish',
            'price' => '200',
            'images' => [
                UploadedFile::fake()->image('dish-front.jpg', 10, 10),
                UploadedFile::fake()->image('dish-side.jpg', 12, 12),
            ],
        ], $headers)
            ->assertCreated()
            ->assertJsonCount(2, 'data.images')
            ->json('data');

        $primaryPath = $product['image_path'];
        $secondaryImage = $product['images'][1];
        Storage::disk('public')->assertExists($primaryPath);
        Storage::disk('public')->assertExists($secondaryImage['image_path']);

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Over-limit dish',
            'price' => '200',
            'images' => [
                UploadedFile::fake()->image('dish-a.jpg', 10, 10),
                UploadedFile::fake()->image('dish-b.jpg', 12, 12),
                UploadedFile::fake()->image('dish-c.jpg', 14, 14),
            ],
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'image_limit_exceeded');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}",
            ['remove_images' => [$secondaryImage['id']]],
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(1, 'data.images')
            ->assertJsonPath('data.image_path', $primaryPath);

        Storage::disk('public')->assertMissing($secondaryImage['image_path']);
        Storage::disk('public')->assertExists($primaryPath);

        $updated = $this->patch(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}",
            ['images' => [UploadedFile::fake()->image('dish-back.jpg')]],
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(2, 'data.images')
            ->json('data');

        $nextPrimaryPath = $updated['images'][1]['image_path'];
        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}",
            ['remove_image' => true],
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(1, 'data.images')
            ->assertJsonPath('data.image_path', $nextPrimaryPath)
            ->assertJsonPath('data.images.0.is_primary', true);

        $this->patch(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}",
            ['images' => [
                UploadedFile::fake()->image('dish-extra.jpg', 16, 16),
                UploadedFile::fake()->image('dish-extra-2.jpg', 18, 18),
            ]],
            $headers,
        )->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'image_limit_exceeded');

        Storage::disk('public')->assertMissing($primaryPath);
        Storage::disk('public')->assertExists($nextPrimaryPath);
    }

    public function test_plan_with_image_limit_above_five_allows_more_than_five_images(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(['max_images_per_product' => 10]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $images = [];
        for ($i = 1; $i <= 6; $i++) {
            $images[] = UploadedFile::fake()->image("dish-{$i}.jpg", 10 + $i, 10 + $i);
        }

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Big gallery dish',
            'price' => '200',
            'images' => $images,
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->assertJsonCount(6, 'data.images');
    }

    public function test_plan_feature_flags_block_variable_products_and_gallery_images(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create([
            'max_images_per_product' => 5,
            'feature_flags' => [
                'variable_products' => false,
                'product_gallery' => false,
            ],
        ]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $headers = $this->actingAsUser($owner);

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Sized dish',
            'is_variable' => true,
            'variants' => [
                ['name' => 'Small', 'price' => '100'],
                ['name' => 'Large', 'price' => '150'],
            ],
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'feature_unavailable')
            ->assertJsonPath('errors.0.field', 'is_variable');

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Single photo dish',
            'price' => '200',
            'image' => UploadedFile::fake()->image('main.jpg'),
        ], $headers)
            ->assertCreated()
            ->assertJsonPath('data.name', 'Single photo dish');

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Gallery dish blocked',
            'price' => '200',
            'images' => [UploadedFile::fake()->image('gallery.jpg')],
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'feature_unavailable')
            ->assertJsonPath('errors.0.field', 'images');
    }

    public function test_plan_feature_flags_allow_variable_products_and_gallery_images_when_enabled(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create([
            'max_images_per_product' => 5,
            'feature_flags' => [
                'variable_products' => true,
                'product_gallery' => true,
            ],
        ]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Sized photo dish',
            'is_variable' => true,
            'variants' => [
                ['name' => 'Small', 'price' => '100'],
                ['name' => 'Large', 'price' => '150'],
            ],
            'images' => [UploadedFile::fake()->image('gallery.jpg')],
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->assertJsonPath('data.is_variable', true)
            ->assertJsonCount(1, 'data.images');
    }

    public function test_duplicate_main_and_gallery_images_are_stored_once(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(['max_images_per_product' => 5]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();

        $product = $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Duplicate image dish',
            'price' => '200',
            'image' => UploadedFile::fake()->image('main.jpg', 1200, 900),
            'images' => [UploadedFile::fake()->image('gallery.jpg', 1200, 900)],
        ], $this->actingAsUser($owner))
            ->assertCreated()
            ->json('data');

        $this->assertNotNull($product['image_path']);
        $this->assertCount(1, $product['images']);
        $this->assertTrue($product['images'][0]['is_primary']);
        $this->assertDatabaseCount('menu_product_images', 0);
    }

    public function test_oversized_image_upload_reports_the_exact_size_limit(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $path = tempnam(sys_get_temp_dir(), 'amarmenu-upload-');
        $this->assertIsString($path);
        file_put_contents($path, 'oversized upload placeholder');

        try {
            $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
                'menu_category_id' => $category->id,
                'name' => 'Oversized photo dish',
                'price' => '200',
                'image' => new UploadedFile($path, 'large-photo.jpg', 'image/jpeg', UPLOAD_ERR_INI_SIZE, true),
            ], $this->actingAsUser($owner))
                ->assertUnprocessable()
                ->assertJsonPath('errors.0.code', 'validation_error')
                ->assertJsonPath('errors.0.field', 'image')
                ->assertJsonPath('errors.0.message', 'The image is too large. Maximum allowed size is 5 MB.');
        } finally {
            @unlink($path);
        }

        $this->assertDatabaseMissing('menu_products', ['name' => 'Oversized photo dish']);
    }

    public function test_interrupted_gallery_image_upload_reports_the_exact_error(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $path = tempnam(sys_get_temp_dir(), 'amarmenu-upload-');
        $this->assertIsString($path);
        file_put_contents($path, 'partial upload placeholder');

        try {
            $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
                'menu_category_id' => $category->id,
                'name' => 'Interrupted photo dish',
                'price' => '200',
                'images' => [new UploadedFile($path, 'partial-photo.jpg', 'image/jpeg', UPLOAD_ERR_PARTIAL, true)],
            ], $this->actingAsUser($owner))
                ->assertUnprocessable()
                ->assertJsonPath('errors.0.code', 'validation_error')
                ->assertJsonPath('errors.0.field', 'images.0')
                ->assertJsonPath('errors.0.message', 'The image upload was interrupted. Please try again.');
        } finally {
            @unlink($path);
        }
    }

    public function test_product_names_are_unique_per_restaurant_case_insensitively(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        foreach ([$restaurant, $otherRestaurant] as $target) {
            RestaurantMember::factory()->create([
                'restaurant_id' => $target->id,
                'user_id' => $owner->id,
                'role' => MemberRole::Owner,
                'status' => MemberStatus::Active,
            ]);
        }
        $category = MenuCategory::factory()->for($restaurant)->create();
        $otherCategory = MenuCategory::factory()->for($otherRestaurant)->create();
        $headers = $this->actingAsUser($owner);

        $product = $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Beef Burger',
            'price' => 200,
        ], $headers)->assertCreated()->json('data');

        $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => '  beef burger  ',
            'price' => 250,
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'name')
            ->assertJsonPath('errors.0.message', 'A product with this name already exists.');

        $second = $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Chicken Burger',
            'price' => 220,
        ], $headers)->assertCreated()->json('data');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}",
            ['name' => 'Beef Burger', 'price' => 210],
            $headers,
        )->assertOk();

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$second['id']}",
            ['name' => 'BEEF BURGER'],
            $headers,
        )
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'name')
            ->assertJsonPath('errors.0.message', 'A product with this name already exists.');

        $this->postJson("/api/v1/restaurants/{$otherRestaurant->id}/menu-products", [
            'menu_category_id' => $otherCategory->id,
            'name' => 'Beef Burger',
            'price' => 200,
        ], $headers)->assertCreated();
    }

    public function test_deleting_a_product_removes_all_gallery_files(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create(['max_images_per_product' => 2]);
        $restaurant = Restaurant::factory()->active()->create(['subscription_plan_id' => $plan->id]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $headers = $this->actingAsUser($owner);

        $product = $this->post("/api/v1/restaurants/{$restaurant->id}/menu-products", [
            'menu_category_id' => $category->id,
            'name' => 'Disposable gallery',
            'price' => '200',
            'images' => [
                UploadedFile::fake()->image('dish-front.jpg', 10, 10),
                UploadedFile::fake()->image('dish-side.jpg', 12, 12),
            ],
        ], $headers)->assertCreated()->json('data');
        $paths = array_column($product['images'], 'image_path');

        $this->deleteJson(
            "/api/v1/restaurants/{$restaurant->id}/menu-products/{$product['id']}",
            [],
            $headers,
        )->assertOk();

        foreach ($paths as $path) {
            Storage::disk('public')->assertMissing($path);
        }

        $this->assertDatabaseMissing('menu_product_images', ['menu_product_id' => $product['id']]);
    }

    public function test_product_update_rejects_a_currency_that_differs_from_its_restaurant(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'currency' => 'BDT',
        ]);

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$product->id}", [
            'currency' => 'USD',
        ], $this->actingAsUser($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'currency');

        $this->assertDatabaseHas('menu_products', [
            'id' => $product->id,
            'currency' => 'BDT',
        ]);
    }

    public function test_product_update_uses_the_restaurant_currency_when_currency_is_null(): void
    {
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => MemberStatus::Active,
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'currency' => 'BDT',
        ]);

        $this->patchJson("/api/v1/restaurants/{$restaurant->id}/menu-products/{$product->id}", [
            'currency' => null,
        ], $this->actingAsUser($owner))
            ->assertOk()
            ->assertJsonPath('data.currency', 'BDT');

        $this->assertDatabaseHas('menu_products', [
            'id' => $product->id,
            'currency' => 'BDT',
        ]);
    }

    public function test_user_cannot_manage_another_restaurants_menu(): void
    {
        $userA = User::factory()->create();
        $restaurantA = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurantA->id, 'user_id' => $userA->id, 'role' => MemberRole::Owner, 'status' => MemberStatus::Active]);

        $restaurantB = Restaurant::factory()->active()->create();
        $categoryB = MenuCategory::factory()->create(['restaurant_id' => $restaurantB->id, 'name' => 'B Cat']);
        $productB = MenuProduct::factory()->create(['restaurant_id' => $restaurantB->id, 'menu_category_id' => $categoryB->id, 'name' => 'B Prod']);

        $headers = $this->actingAsUser($userA);

        $this->getJson("/api/v1/restaurants/{$restaurantB->id}/menu-categories", $headers)->assertStatus(403);
        $this->postJson("/api/v1/restaurants/{$restaurantB->id}/menu-categories", ['name' => 'X'], $headers)->assertStatus(403);
        $this->patchJson("/api/v1/restaurants/{$restaurantB->id}/menu-categories/{$categoryB->id}", ['name' => 'Y'], $headers)->assertStatus(403);
        $this->deleteJson("/api/v1/restaurants/{$restaurantB->id}/menu-categories/{$categoryB->id}", [], $headers)->assertStatus(403);

        $this->getJson("/api/v1/restaurants/{$restaurantB->id}/menu-products", $headers)->assertStatus(403);
        $this->patchJson("/api/v1/restaurants/{$restaurantB->id}/menu-products/{$productB->id}", ['name' => 'Y'], $headers)->assertStatus(403);
    }

    public function test_cashier_cannot_manage_menu(): void
    {
        $cashier = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create(['restaurant_id' => $restaurant->id, 'user_id' => $cashier->id, 'role' => MemberRole::Cashier, 'status' => MemberStatus::Active]);

        $headers = $this->actingAsUser($cashier);
        $this->postJson("/api/v1/restaurants/{$restaurant->id}/menu-categories", ['name' => 'Nope'], $headers)->assertStatus(403);
    }

    public function test_public_menu_returns_only_active_restaurant_menu(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Tasty']);
        $restaurant->slug = 'tasty-place';
        $restaurant->save();

        $activeCat = MenuCategory::factory()->create(['restaurant_id' => $restaurant->id, 'name' => 'Mains', 'is_active' => true, 'sort_order' => 1]);
        $hiddenCat = MenuCategory::factory()->create(['restaurant_id' => $restaurant->id, 'name' => 'Hidden', 'is_active' => false, 'sort_order' => 2]);
        $availableProduct = MenuProduct::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_category_id' => $activeCat->id,
            'name' => 'Biriyani',
            'is_available' => true,
            'is_variable' => true,
            'price' => 250,
            'image_path' => 'restaurants/tasty/menu/biriyani.jpg',
        ]);
        $availableProduct->variants()->create(['name' => 'Half', 'price' => '160.00', 'sort_order' => 0]);
        $availableProduct->variants()->create(['name' => 'Full', 'price' => '250.00', 'sort_order' => 1]);
        MenuProductImage::factory()->for($availableProduct, 'product')->create([
            'image_path' => 'restaurants/tasty/menu/biriyani-side.jpg',
        ]);
        MenuProduct::factory()->create(['restaurant_id' => $restaurant->id, 'menu_category_id' => $activeCat->id, 'name' => 'Old Item', 'is_available' => false, 'price' => 100]);
        MenuProduct::factory()->create(['restaurant_id' => $restaurant->id, 'menu_category_id' => $hiddenCat->id, 'name' => 'Secret', 'is_available' => true, 'price' => 100]);

        $res = $this->getJson('/api/v1/restaurants/tasty-place/menu')->assertOk();
        $res->assertJsonPath('data.restaurant.slug', 'tasty-place');
        $res->assertJsonCount(1, 'data.categories');
        $res->assertJsonPath('data.categories.0.name', 'Mains');
        $res->assertJsonCount(1, 'data.categories.0.products');
        $res->assertJsonPath('data.categories.0.products.0.name', 'Biriyani');
        $res->assertJsonPath('data.categories.0.products.0.is_variable', true);
        $res->assertJsonCount(2, 'data.categories.0.products.0.variants');
        $res->assertJsonPath('data.categories.0.products.0.variants.0.name', 'Half');
        $res->assertJsonPath('data.categories.0.products.0.variants.1.price', '250.00');
        $res->assertJsonCount(2, 'data.categories.0.products.0.images');

        $pending = Restaurant::factory()->create(['slug' => 'pending-place']);
        $this->getJson('/api/v1/restaurants/pending-place/menu')->assertStatus(404);
    }
}
