<?php

namespace Tests\Feature\Orders;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Support\CartPricing;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class GuestCartTest extends TestCase
{
    use RefreshDatabase;

    public function test_cart_total_uses_exact_decimal_arithmetic_for_large_subtotals(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant, ['price' => '9999999999.99']);
        $cart = Cart::factory()->for($restaurant)->create();
        $timestamp = now();
        $rows = [];

        for ($index = 0; $index < 10001; $index++) {
            $rows[] = [
                'id' => (string) Str::uuid(),
                'cart_id' => $cart->id,
                'menu_product_id' => $product->id,
                'quantity' => 1,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ];

            if (count($rows) === 100) {
                CartItem::query()->insert($rows);
                $rows = [];
            }
        }

        if ($rows !== []) {
            CartItem::query()->insert($rows);
        }

        $this->assertSame('100009999999899.99', CartPricing::summarize($cart)['subtotal']);
    }

    public function test_guest_can_create_and_use_a_dine_in_cart(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $product = $this->createProduct($restaurant, ['price' => '12.50']);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";

        $cartResponse = $this->postJson($cartUrl, [
            'fulfillment_type' => 'dine_in',
            'table_code' => $table->code,
            'restaurant_id' => $otherRestaurant->id,
            'table_id' => $otherTable->id,
            'price' => '0.01',
            'currency' => 'USD',
            'total' => '0.01',
        ])->assertCreated();

        $token = $this->cartTokenFromResponse($cartResponse);
        $cartId = $cartResponse->json('data.id');
        $this->assertNotEmpty($token);
        $cartResponse->assertJsonPath('data.restaurant_id', $restaurant->id)
            ->assertJsonPath('data.table.id', $table->id);

        $this->postJson($cartUrl, [
            'fulfillment_type' => 'dine_in',
            'table_code' => $table->code,
        ], ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonMissingPath('data.token')
            ->assertJsonPath('data.id', $cartId);

        $itemsUrl = "{$cartUrl}/items";
        $this->postJson($itemsUrl, [
            'product_id' => $product->id,
            'quantity' => 2,
            'restaurant_id' => $otherRestaurant->id,
            'price' => '0.01',
            'currency' => 'USD',
            'total' => '0.01',
        ], ['X-Cart-Token' => $token])
            ->assertCreated()
            ->assertJsonMissingPath('data.token')
            ->assertJsonPath('data.items.0.quantity', 2)
            ->assertJsonPath('data.items.0.unit_price', '12.50')
            ->assertJsonPath('data.items.0.line_total', '25.00')
            ->assertJsonPath('data.total', '25.00')
            ->assertJsonPath('data.currency', 'BDT');

        $product->update(['price' => '15.00']);

        $this->patchJson("{$itemsUrl}/{$product->id}", [
            'quantity' => 3,
        ], ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonMissingPath('data.token')
            ->assertJsonPath('data.items.0.quantity', 3)
            ->assertJsonPath('data.items.0.line_total', '45.00')
            ->assertJsonPath('data.total', '45.00');

        $product->update(['is_available' => false]);
        $this->getJson($cartUrl, ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonMissingPath('data.token')
            ->assertJsonCount(0, 'data.items')
            ->assertJsonPath('data.total', '0.00');

        $this->deleteJson("{$itemsUrl}/{$product->id}", [], ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonMissingPath('data.token')
            ->assertJsonCount(0, 'data.items');

        $this->getJson($cartUrl, ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonMissingPath('data.token')
            ->assertJsonCount(0, 'data.items');
    }

    public function test_variable_product_sizes_use_server_prices_and_keep_separate_cart_items(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant, [
            'name' => 'Cheese pizza',
            'is_variable' => true,
            'price' => '100.00',
        ]);
        $small = $product->variants()->create(['name' => 'Small', 'price' => '320.00', 'sort_order' => 0]);
        $large = $product->variants()->create(['name' => 'Large', 'price' => '520.00', 'sort_order' => 1]);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $itemsUrl = "{$cartUrl}/items";

        $this->postJson($itemsUrl, [
            'product_id' => $product->id,
            'quantity' => 1,
        ], ['X-Cart-Token' => $token])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'variant_id');

        $smallCart = $this->postJson($itemsUrl, [
            'product_id' => $product->id,
            'variant_id' => $small->id,
            'quantity' => 1,
            'price' => '0.01',
        ], ['X-Cart-Token' => $token])
            ->assertCreated()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.unit_price', '320.00')
            ->assertJsonPath('data.items.0.name', 'Cheese pizza · Small')
            ->json('data');

        $largeCart = $this->postJson($itemsUrl, [
            'product_id' => $product->id,
            'variant_id' => $large->id,
            'quantity' => 2,
        ], ['X-Cart-Token' => $token])
            ->assertCreated()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.1.unit_price', '520.00')
            ->assertJsonPath('data.items.1.line_total', '1040.00')
            ->assertJsonPath('data.total', '1360.00')
            ->json('data');

        $largeCartItemId = $largeCart['items'][1]['cart_item_id'];
        $this->patchJson("{$itemsUrl}/{$largeCartItemId}", ['quantity' => 1], ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonPath('data.items.1.quantity', 1)
            ->assertJsonPath('data.total', '840.00');

        $smallCartItemId = $smallCart['items'][0]['cart_item_id'];
        $this->deleteJson("{$itemsUrl}/{$smallCartItemId}", [], ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.variant_id', $large->id);
    }

    public function test_guest_can_create_takeaway_cart_without_a_table(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";

        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated()
            ->assertJsonPath('data.table', null);

        $this->postJson($cartUrl, [
            'fulfillment_type' => 'takeaway',
            'table_code' => 'table001',
        ])->assertUnprocessable();

        $this->postJson($cartUrl, [
            'fulfillment_type' => 'takeaway',
            'table_code' => null,
        ])->assertUnprocessable();
    }

    public function test_cart_context_mismatch_returns_409(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated();

        $this->postJson($cartUrl, [
            'fulfillment_type' => 'dine_in',
            'table_code' => $table->code,
        ], ['X-Cart-Token' => $token])
            ->assertStatus(409)
            ->assertJsonPath('errors.0.code', 'cart_context_mismatch');

        $otherRestaurant = Restaurant::factory()->active()->create();
        $this->postJson("/api/v1/public/restaurants/{$otherRestaurant->slug}/cart", [
            'fulfillment_type' => 'takeaway',
        ], ['X-Cart-Token' => $token])
            ->assertStatus(409)
            ->assertJsonPath('errors.0.code', 'cart_context_mismatch');

        $otherTable = RestaurantTable::factory()->for($restaurant)->create();
        $dineInCartResponse = $this->postJson($cartUrl, [
            'fulfillment_type' => 'dine_in',
            'table_code' => $table->code,
        ]);
        $dineInToken = $this->cartTokenFromResponse($dineInCartResponse);
        $dineInCartResponse->assertCreated();

        $this->postJson($cartUrl, [
            'fulfillment_type' => 'dine_in',
            'table_code' => $otherTable->code,
        ], ['X-Cart-Token' => $dineInToken])
            ->assertStatus(409)
            ->assertJsonPath('errors.0.code', 'cart_context_mismatch');
    }

    public function test_cannot_add_product_from_another_restaurant(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $otherProduct = $this->createProduct($otherRestaurant);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated();

        $this->postJson("{$cartUrl}/items", [
            'product_id' => $otherProduct->id,
            'quantity' => 1,
        ], ['X-Cart-Token' => $token])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'product_id');
    }

    public function test_cannot_add_a_legacy_product_with_a_mismatched_currency_to_a_cart(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        $product = $this->createProduct($restaurant, ['currency' => 'USD']);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated();

        $this->postJson("{$cartUrl}/items", [
            'product_id' => $product->id,
            'quantity' => 1,
        ], ['X-Cart-Token' => $token])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'product_id');

        $this->assertDatabaseMissing('cart_items', [
            'cart_id' => $cartResponse->json('data.id'),
            'menu_product_id' => $product->id,
        ]);
    }

    public function test_cart_pricing_rejects_an_existing_legacy_currency_mismatch(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        $product = $this->createProduct($restaurant, ['currency' => 'USD']);
        $cart = Cart::factory()->for($restaurant)->create();
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";

        $this->getJson($cartUrl, ['X-Cart-Token' => $cart->token])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'product_id');

        $this->assertDatabaseHas('cart_items', [
            'cart_id' => $cart->id,
            'menu_product_id' => $product->id,
        ]);
    }

    public function test_expired_cart_is_treated_as_absent(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated();

        Cart::query()->where('token', $token)->update([
            'expires_at' => now()->subMinute(),
        ]);

        $this->getJson($cartUrl, ['X-Cart-Token' => $token])->assertNotFound();

        $newCartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway'], [
            'X-Cart-Token' => $token,
        ])->assertCreated();
        $newToken = $this->cartTokenFromResponse($newCartResponse);

        $this->assertNotSame($token, $newToken);
    }

    public function test_quantity_and_unavailable_product_validation(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $unavailableProduct = $this->createProduct($restaurant, ['is_available' => false]);
        $product = $this->createProduct($restaurant);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated();

        foreach ([0, 51] as $quantity) {
            $this->postJson("{$cartUrl}/items", [
                'product_id' => $product->id,
                'quantity' => $quantity,
            ], ['X-Cart-Token' => $token])
                ->assertUnprocessable()
                ->assertJsonPath('errors.0.field', 'quantity');
        }

        $this->postJson("{$cartUrl}/items", [
            'product_id' => $unavailableProduct->id,
            'quantity' => 1,
        ], ['X-Cart-Token' => $token])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'product_id');
    }

    public function test_dine_in_cart_requires_a_table_in_the_active_restaurant(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";

        $this->postJson($cartUrl, [
            'fulfillment_type' => 'dine_in',
            'table_code' => $otherTable->code,
        ])->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'table_code');
    }

    public function test_guest_can_delete_a_cart(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);
        $cartResponse->assertCreated();

        $this->deleteJson($cartUrl, [], ['X-Cart-Token' => $token])
            ->assertOk()
            ->assertJsonStructure(['data', 'meta', 'errors']);

        $this->getJson($cartUrl, ['X-Cart-Token' => $token])->assertNotFound();
    }

    public function test_product_in_an_inactive_category_cannot_be_added_to_a_cart(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $category = MenuCategory::factory()->for($restaurant)->create(['is_active' => false]);
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'price' => '100.00',
            'is_available' => true,
        ]);
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";
        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway']);
        $token = $this->cartTokenFromResponse($cartResponse);

        $this->postJson("{$cartUrl}/items", [
            'product_id' => $product->id,
            'quantity' => 1,
        ], ['X-Cart-Token' => $token])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'product_id');
    }

    public function test_cart_cookie_is_secure_over_https(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $cartUrl = "/api/v1/public/restaurants/{$restaurant->slug}/cart";

        $cartResponse = $this->postJson($cartUrl, ['fulfillment_type' => 'takeaway'], [
            'X-Forwarded-Proto' => 'https',
        ])->assertCreated();

        $cookie = $cartResponse->getCookie('amarmenu_cart', false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isSecure());
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('lax', $cookie->getSameSite());
    }

    private function createProduct(Restaurant $restaurant, array $attributes = []): MenuProduct
    {
        $category = MenuCategory::factory()->for($restaurant)->create();

        return MenuProduct::factory()->for($restaurant)->for($category, 'category')->create($attributes);
    }

    private function cartTokenFromResponse(TestResponse $response): string
    {
        $response->assertJsonMissingPath('data.token');
        $cookie = $response->getCookie('amarmenu_cart', false);

        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('/', $cookie->getPath());
        $this->assertSame('lax', $cookie->getSameSite());
        $this->assertSame(app()->environment('production'), $cookie->isSecure());
        $this->assertEqualsWithDelta(604800, $cookie->getMaxAge(), 2);

        return $cookie->getValue();
    }
}
