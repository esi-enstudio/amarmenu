<?php

namespace Tests\Feature\Cache;

use App\Enums\RestaurantStatus;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Support\Cache\CacheVersion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PublicCacheTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_public_menu_and_profile_are_cached_and_invalidate_immediately(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Tasty', 'slug' => 'tasty-place']);
        $category = MenuCategory::factory()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Mains',
            'is_active' => true,
            'sort_order' => 1,
        ]);
        $product = MenuProduct::factory()->create([
            'restaurant_id' => $restaurant->id,
            'menu_category_id' => $category->id,
            'name' => 'Biriyani',
            'is_available' => true,
            'is_variable' => true,
            'price' => 250,
        ]);
        $product->variants()->create(['name' => 'Half', 'price' => '160.00', 'sort_order' => 0]);
        $product->variants()->create(['name' => 'Full', 'price' => '250.00', 'sort_order' => 1]);

        $this->getJson('/api/v1/restaurants/tasty-place/menu')
            ->assertOk()
            ->assertJsonPath('data.categories.0.products.0.name', 'Biriyani')
            ->assertJsonCount(2, 'data.categories.0.products.0.variants');

        $publicMenuKey = CacheVersion::key("restaurant:{$restaurant->id}:content", 'public_menu_v5');
        $this->assertTrue(Cache::has($publicMenuKey));
        $cachedMenu = Cache::get($publicMenuKey);
        $this->assertIsArray($cachedMenu['categories'][0]['products'][0]['variants']);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/v1/restaurants/tasty-place/menu')
            ->assertOk()
            ->assertJsonPath('data.categories.0.products.0.name', 'Biriyani');
        $queries = collect(DB::getQueryLog())->pluck('query');
        DB::disableQueryLog();
        $this->assertFalse($queries->contains(fn (string $query): bool => str_contains($query, 'menu_categories')
            || str_contains($query, 'menu_products')
            || str_contains($query, 'restaurants')));

        $product->update(['name' => 'Chicken Biriyani']);
        $this->getJson('/api/v1/restaurants/tasty-place/menu')
            ->assertOk()
            ->assertJsonPath('data.categories.0.products.0.name', 'Chicken Biriyani');

        $this->getJson('/api/v1/restaurants/tasty-place')
            ->assertOk()
            ->assertJsonPath('data.name', 'Tasty')
            ->assertJsonMissingPath('data.status')
            ->assertJsonMissingPath('data.subscription_plan_id')
            ->assertJsonMissingPath('data.subscription_expires_at')
            ->assertJsonMissingPath('data.approved_at');
        $this->assertTrue(Cache::has(CacheVersion::key("restaurant:{$restaurant->id}:content", 'profile_v3')));

        $restaurant->update(['name' => 'Tasty Updated']);
        $this->getJson('/api/v1/restaurants/tasty-place')
            ->assertOk()
            ->assertJsonPath('data.name', 'Tasty Updated');

        $restaurant->update(['status' => RestaurantStatus::Suspended]);
        $this->getJson('/api/v1/restaurants/tasty-place/menu')->assertNotFound();
        $this->getJson('/api/v1/restaurants/tasty-place')->assertNotFound();
    }

    public function test_public_table_lookup_is_cached_and_invalidates_on_table_change(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create([
            'name' => 'Window 1',
            'code' => 'window01',
            'is_active' => true,
        ]);

        $this->getJson('/api/v1/public/tables/window01')
            ->assertOk()
            ->assertJsonPath('data.table.name', 'Window 1');
        $this->assertTrue(Cache::has(CacheVersion::key('tables', 'table_v2:window01')));

        $table->update(['name' => 'Window 2']);
        $this->getJson('/api/v1/public/tables/window01')
            ->assertOk()
            ->assertJsonPath('data.table.name', 'Window 2');

        $table->update(['is_active' => false]);
        $this->getJson('/api/v1/public/tables/window01')->assertNotFound();
    }
}
