<?php

namespace Tests\Feature\Orders;

use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\MenuProductReview;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class PublicMenuReviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Cache::flush();
        RateLimiter::clear(sha1('|127.0.0.1'));
    }

    public function test_public_menu_includes_rating_summary_and_ordered_quantity(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['slug' => 'review-place']);
        $category = MenuCategory::factory()->for($restaurant)->create([
            'name' => 'Mains',
            'is_active' => true,
        ]);
        $popular = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'name' => 'Popular Dish',
            'is_available' => true,
        ]);
        $other = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'name' => 'Other Dish',
            'is_available' => true,
        ]);

        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $popular->id,
            'rating' => 5,
        ]);
        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $popular->id,
            'rating' => 5,
        ]);
        MenuProductReview::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $popular->id,
            'rating' => 2,
        ]);

        $order = Order::factory()->for($restaurant)->create();
        OrderItem::factory()->create([
            'order_id' => $order->id,
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $popular->id,
            'quantity' => 4,
        ]);
        OrderItem::factory()->create([
            'order_id' => $order->id,
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $other->id,
            'quantity' => 1,
        ]);

        $response = $this->getJson('/api/v1/restaurants/review-place/menu')->assertOk();
        $products = collect($response->json('data.categories.0.products'))->keyBy('name');

        $this->assertEquals(4.0, $products['Popular Dish']['rating_average']);
        $this->assertSame(3, $products['Popular Dish']['rating_count']);
        $this->assertSame(4, $products['Popular Dish']['ordered_quantity']);

        $this->assertNull($products['Other Dish']['rating_average']);
        $this->assertSame(0, $products['Other Dish']['rating_count']);
        $this->assertSame(1, $products['Other Dish']['ordered_quantity']);
    }

    public function test_guest_can_submit_and_list_reviews_with_cursor_pagination(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['slug' => 'review-place']);
        $category = MenuCategory::factory()->for($restaurant)->create(['is_active' => true]);
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'is_available' => true,
        ]);

        $first = $this->postJson($this->reviewsUrl($restaurant, $product), [
            'reviewer_name' => 'Rahim',
            'rating' => 5,
            'comment' => 'Great food',
        ])
            ->assertCreated()
            ->assertJsonPath('data.reviewer_name', 'Rahim')
            ->assertJsonPath('data.rating', 5)
            ->assertJsonPath('data.comment', 'Great food');

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 4,
        ])->assertCreated();

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'reviewer_name' => 'Karim',
            'rating' => 3,
            'comment' => 'Okay',
        ])->assertCreated();

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 1.5,
        ])
            ->assertCreated()
            ->assertJsonPath('data.rating', 1.5);
        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 4.5,
        ])
            ->assertCreated()
            ->assertJsonPath('data.rating', 4.5);

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 6,
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'rating');

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 3.2,
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'rating');

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 'not-a-number',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'rating');

        $page = $this->getJson($this->reviewsUrl($restaurant, $product).'?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.total', 5)
            ->assertJsonPath('meta.average', 3.6)
            ->assertJsonPath('meta.has_more', true)
            ->assertJsonPath('meta.prev_cursor', null);

        $nextCursor = $page->json('meta.next_cursor');
        $this->assertIsString($nextCursor);

        $this->getJson($this->reviewsUrl($restaurant, $product).'?per_page=2&cursor='.urlencode($nextCursor))
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.has_more', true);

        $this->getJson($this->reviewsUrl($restaurant, $product).'?cursor=not-a-valid-cursor')
            ->assertOk()
            ->assertJsonCount(5, 'data');

        $this->assertDatabaseHas('menu_product_reviews', [
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $product->id,
            'reviewer_name' => 'Rahim',
            'rating' => 5,
        ]);
        $this->assertDatabaseHas('menu_product_reviews', [
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $product->id,
            'rating' => 4.5,
        ]);
        $this->assertNotEmpty($first->json('data.id'));
    }

    public function test_reviews_are_scoped_to_the_active_restaurant_and_available_product(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['slug' => 'review-place']);
        $otherRestaurant = Restaurant::factory()->active()->create(['slug' => 'other-place']);
        $category = MenuCategory::factory()->for($restaurant)->create(['is_active' => true]);
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'is_available' => true,
        ]);
        $unavailable = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'is_available' => false,
        ]);
        $otherCategory = MenuCategory::factory()->for($otherRestaurant)->create(['is_active' => true]);
        $otherProduct = MenuProduct::factory()->for($otherRestaurant)->for($otherCategory, 'category')->create([
            'is_available' => true,
        ]);
        $pending = Restaurant::factory()->create(['slug' => 'pending-place']);

        $this->getJson($this->reviewsUrl($otherRestaurant, $product))->assertNotFound();
        $this->postJson($this->reviewsUrl($otherRestaurant, $product), ['rating' => 5])->assertNotFound();
        $this->getJson($this->reviewsUrl($restaurant, $otherProduct))->assertNotFound();
        $this->postJson($this->reviewsUrl($restaurant, $otherProduct), ['rating' => 5])->assertNotFound();
        $this->getJson($this->reviewsUrl($restaurant, $unavailable))->assertNotFound();
        $this->postJson($this->reviewsUrl($restaurant, $unavailable), ['rating' => 5])->assertNotFound();
        $this->getJson($this->reviewsUrl($pending, $product))->assertNotFound();

        $this->assertDatabaseCount('menu_product_reviews', 0);
    }

    public function test_submitting_a_review_invalidates_the_cached_menu_rating_immediately(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['slug' => 'review-place']);
        $category = MenuCategory::factory()->for($restaurant)->create(['is_active' => true]);
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'is_available' => true,
        ]);

        $this->getJson('/api/v1/restaurants/review-place/menu')
            ->assertOk()
            ->assertJsonPath('data.categories.0.products.0.rating_average', null)
            ->assertJsonPath('data.categories.0.products.0.rating_count', 0);

        $this->postJson($this->reviewsUrl($restaurant, $product), [
            'rating' => 5,
            'reviewer_name' => 'Rahim',
        ])->assertCreated();

        $this->getJson('/api/v1/restaurants/review-place/menu')
            ->assertOk()
            ->assertJsonPath('data.categories.0.products.0.rating_average', 5)
            ->assertJsonPath('data.categories.0.products.0.rating_count', 1);
    }

    public function test_reviews_are_rate_limited_per_ip_and_product(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['slug' => 'review-place']);
        $category = MenuCategory::factory()->for($restaurant)->create(['is_active' => true]);
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'is_available' => true,
        ]);
        $otherProduct = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'is_available' => true,
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson($this->reviewsUrl($restaurant, $product), ['rating' => 4])->assertCreated();
        }
        $this->postJson($this->reviewsUrl($restaurant, $product), ['rating' => 4])
            ->assertStatus(429)
            ->assertJsonPath('errors.0.code', 'too_many_requests');

        $this->postJson($this->reviewsUrl($restaurant, $otherProduct), ['rating' => 4])->assertCreated();
        $this->postJson($this->reviewsUrl($restaurant, $product), ['rating' => 4], [
            'X-Forwarded-For' => '203.0.113.50',
        ])->assertCreated();
    }

    private function reviewsUrl(Restaurant $restaurant, MenuProduct $product): string
    {
        return "/api/v1/public/restaurants/{$restaurant->slug}/menu-products/{$product->id}/reviews";
    }
}
