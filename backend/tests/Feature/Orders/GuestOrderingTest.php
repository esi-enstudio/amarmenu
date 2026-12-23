<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\OrderStatus;
use App\Models\Cart;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class GuestOrderingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        RateLimiter::clear(sha1('|127.0.0.1'));
    }

    public function test_guest_can_place_dine_in_order_and_track_it(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $product = $this->createProduct($restaurant, ['name' => 'Chicken Curry', 'price' => '150.00']);
        $cart = $this->createCart($restaurant, FulfillmentType::DineIn, $table);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 2]);

        $response = $this->placeOrder($cart, [
            'customer_name' => 'Rahim',
            'customer_phone' => '01712345678',
            'note' => 'Less spice',
            'price' => 1,
            'currency' => 'USD',
            'total' => 1,
        ]);

        $response->assertCreated()
            ->assertJsonMissingPath('data.token')
            ->assertJsonPath('data.status', 'placed')
            ->assertJsonPath('data.fulfillment_type', 'dine_in')
            ->assertJsonPath('data.table.id', $table->id)
            ->assertJsonPath('data.total', '300.00')
            ->assertJsonPath('data.subtotal', '300.00')
            ->assertJsonPath('data.currency', 'BDT')
            ->assertJsonPath('data.customer_name', 'Rahim')
            ->assertJsonPath('data.customer_phone', '01712345678')
            ->assertJsonPath('data.note', 'Less spice')
            ->assertJsonPath('data.items.0.product_name', 'Chicken Curry')
            ->assertJsonPath('data.items.0.quantity', 2)
            ->assertJsonPath('data.items.0.unit_price', '150.00')
            ->assertJsonPath('data.items.0.line_total', '300.00');

        $order = Order::query()->findOrFail($response->json('data.id'));
        $this->assertMatchesRegularExpression('/^AM-\d{6}-[A-Z0-9]{6}$/', $order->order_number);
        $this->assertSame(OrderStatus::Placed, $order->status);
        $this->assertNotNull($order->placed_at);
        $this->assertSame('Chicken Curry', $order->items()->firstOrFail()->product_name);
        $this->assertDatabaseMissing('carts', ['id' => $cart->id]);
        $this->assertDatabaseHas('audit_logs', [
            'restaurant_id' => $restaurant->id,
            'action' => 'order.placed',
            'entity_type' => Order::class,
            'entity_id' => $order->id,
        ]);
    }

    public function test_guest_can_place_takeaway_order(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant);
        $cart = $this->createCart($restaurant);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);

        $this->placeOrder($cart)
            ->assertCreated()
            ->assertJsonPath('data.fulfillment_type', 'takeaway')
            ->assertJsonPath('data.table', null);
    }

    public function test_order_keeps_selected_product_size_and_price_snapshot(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant, [
            'name' => 'Pepperoni pizza',
            'is_variable' => true,
            'price' => '320.00',
        ]);
        $variant = $product->variants()->create([
            'name' => 'Large',
            'price' => '520.00',
            'sort_order' => 1,
        ]);
        $cart = $this->createCart($restaurant);
        $cart->items()->create([
            'menu_product_id' => $product->id,
            'menu_product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);

        $variant->update(['price' => '600.00']);

        $this->placeOrder($cart)
            ->assertCreated()
            ->assertJsonPath('data.items.0.product_name', 'Pepperoni pizza · Large')
            ->assertJsonPath('data.items.0.unit_price', '600.00')
            ->assertJsonPath('data.items.0.line_total', '1200.00')
            ->assertJsonPath('data.total', '1200.00');
    }

    public function test_order_placement_recalculates_totals_and_ignores_client_tampering(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        $otherRestaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $product = $this->createProduct($restaurant, ['price' => '10.00']);
        $cart = $this->createCart($restaurant, FulfillmentType::DineIn, $table);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 2]);
        $product->update(['price' => '25.75']);

        $this->placeOrder($cart, [
            'price' => '1.00',
            'currency' => 'USD',
            'total' => '1.00',
            'fulfillment_type' => 'takeaway',
            'restaurant_id' => $otherRestaurant->id,
            'table_id' => $otherTable->id,
        ])
            ->assertCreated()
            ->assertJsonPath('data.restaurant_id', $restaurant->id)
            ->assertJsonPath('data.fulfillment_type', 'dine_in')
            ->assertJsonPath('data.table.id', $table->id)
            ->assertJsonPath('data.items.0.unit_price', '25.75')
            ->assertJsonPath('data.items.0.line_total', '51.50')
            ->assertJsonPath('data.total', '51.50')
            ->assertJsonPath('data.currency', 'BDT');
    }

    public function test_order_placement_rejects_a_legacy_currency_mismatch_without_charging_or_deleting_the_cart(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['currency' => 'BDT']);
        $product = $this->createProduct($restaurant, ['price' => '10.00', 'currency' => 'USD']);
        $cart = $this->createCart($restaurant);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 2]);

        $this->placeOrder($cart, ['currency' => 'BDT', 'total' => '20.00'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'product_id');

        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseHas('carts', ['id' => $cart->id]);
    }

    public function test_public_tracking_requires_valid_token_and_omits_pii(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant);
        $firstCart = $this->createCart($restaurant);
        $firstCart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $firstOrder = $this->placeOrder($firstCart, [
            'customer_name' => 'Rahim',
            'customer_phone' => '01712345678',
            'note' => 'Less spice',
        ])->assertCreated();

        $secondCart = $this->createCart($restaurant);
        $secondCart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $secondOrder = $this->placeOrder($secondCart)->assertCreated();

        $orderNumber = $firstOrder->json('data.order_number');
        $trackingToken = $firstOrder->json('data.tracking_token');
        $this->assertNotEmpty($trackingToken);

        $this->getJson("/api/v1/public/orders/{$orderNumber}?token={$trackingToken}")
            ->assertOk()
            ->assertJsonPath('data.customer_name', 'Rahim')
            ->assertJsonPath('data.restaurant_slug', $restaurant->slug)
            ->assertJsonMissingPath('data.customer_phone')
            ->assertJsonMissingPath('data.phone')
            ->assertJsonMissingPath('data.note');

        $this->getJson("/api/v1/public/orders/{$orderNumber}?token=".Str::random(64))
            ->assertNotFound();

        $this->getJson('/api/v1/public/orders/'.$orderNumber.'?token='.$secondOrder->json('data.tracking_token'))
            ->assertNotFound();
    }

    public function test_staff_cannot_read_another_restaurants_orders(): void
    {
        $restaurantA = Restaurant::factory()->active()->create();
        $restaurantB = Restaurant::factory()->active()->create();
        $productA = $this->createProduct($restaurantA);
        $productB = $this->createProduct($restaurantB);
        $cartA = $this->createCart($restaurantA);
        $cartB = $this->createCart($restaurantB);
        $cartA->items()->create(['menu_product_id' => $productA->id, 'quantity' => 1]);
        $cartB->items()->create(['menu_product_id' => $productB->id, 'quantity' => 1]);
        $orderA = $this->placeOrder($cartA)->assertCreated()->json('data.id');
        $orderB = $this->placeOrder($cartB)->assertCreated()->json('data.id');

        $owner = $this->createMember($restaurantA, MemberRole::Owner);
        $cashier = $this->createMember($restaurantA, MemberRole::Cashier);
        $kitchen = $this->createMember($restaurantA, MemberRole::Kitchen);

        $this->getJson("/api/v1/restaurants/{$restaurantB->id}/orders", $this->authHeaders($owner))
            ->assertForbidden();

        $this->getJson("/api/v1/restaurants/{$restaurantA->id}/orders/{$orderB}", $this->authHeaders($owner))
            ->assertNotFound();

        $this->getJson("/api/v1/restaurants/{$restaurantA->id}/orders", $this->authHeaders($cashier))
            ->assertOk()
            ->assertJsonPath('data.0.id', $orderA);

        $this->getJson("/api/v1/restaurants/{$restaurantA->id}/orders", $this->authHeaders($kitchen))
            ->assertOk()
            ->assertJsonPath('data.0.id', $orderA);
    }

    public function test_staff_orders_list_is_cursor_paginated_with_filters(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $headers = $this->authHeaders($owner);
        $base = now()->subHour();

        for ($i = 0; $i < 12; $i++) {
            Order::factory()->for($restaurant)->create([
                'status' => $i === 0 ? OrderStatus::Served : OrderStatus::Placed,
                'fulfillment_type' => $i === 0 ? FulfillmentType::Takeaway : FulfillmentType::DineIn,
                'customer_name' => $i === 0 ? 'Unique Search Name' : "Guest {$i}",
                'placed_at' => $base->copy()->addMinutes($i),
            ]);
        }

        $first = $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders", $headers)
            ->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.prev_cursor', null)
            ->assertJsonPath('meta.has_more', true);
        $nextCursor = $first->json('meta.next_cursor');
        $this->assertIsString($nextCursor);
        $this->assertGreaterThan(
            $first->json('data.9.placed_at'),
            $first->json('data.0.placed_at'),
        );

        $second = $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders?cursor={$nextCursor}",
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.has_more', false);
        $this->assertNotNull($second->json('meta.prev_cursor'));

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders?cursor=not-a-valid-cursor", $headers)
            ->assertOk()
            ->assertJsonCount(10, 'data');

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders?q=Unique%20Search%20Name&status=served&type=takeaway",
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.customer_name', 'Unique Search Name');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders?status=served", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders?q=unique%20search%20name", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.customer_name', 'Unique Search Name');
    }

    public function test_order_placement_rejects_missing_expired_empty_and_unavailable_carts(): void
    {
        $restaurant = Restaurant::factory()->active()->create();

        $this->postJson($this->orderUrl($restaurant), [], ['X-Cart-Token' => Str::random(64)])
            ->assertUnprocessable();

        $expiredCart = $this->createCart($restaurant);
        $expiredCart->update(['expires_at' => now()->subMinute()]);
        $this->placeOrder($expiredCart)->assertUnprocessable();

        $emptyCart = $this->createCart($restaurant);
        $this->placeOrder($emptyCart)->assertUnprocessable();

        $product = $this->createProduct($restaurant, ['is_available' => true]);
        $unavailableCart = $this->createCart($restaurant);
        $unavailableCart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $product->update(['is_available' => false]);
        $this->placeOrder($unavailableCart)->assertUnprocessable();

        $this->assertDatabaseCount('orders', 0);
    }

    public function test_order_placement_is_limited_to_ten_requests_per_minute(): void
    {
        $restaurant = Restaurant::factory()->active()->create();

        for ($request = 0; $request < 10; $request++) {
            $this->postJson($this->orderUrl($restaurant), [], ['X-Cart-Token' => Str::random(64)])
                ->assertUnprocessable();
        }

        $this->postJson($this->orderUrl($restaurant), [], ['X-Cart-Token' => Str::random(64)])
            ->assertTooManyRequests();
    }

    public function test_order_models_are_tenant_scoped_without_hiding_public_tracking_or_item_snapshots(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant, ['name' => 'Chicken Curry']);
        $cart = $this->createCart($restaurant);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $tenantContext = app(TenantContext::class);
        $placedOrder = $this->placeOrder($cart)->assertCreated();

        $orderId = $placedOrder->json('data.id');
        $orderItemId = $placedOrder->json('data.items.0.id');
        $tenantContext->set($otherRestaurant->id);

        $this->assertSame($otherRestaurant->id, $tenantContext->restaurantId);
        $persistedOrder = Order::query()->withoutGlobalScope('restaurant')->findOrFail($orderId);
        $this->assertCount(0, $persistedOrder->items);
        $this->assertNotEmpty($orderItemId, $placedOrder->getContent());
        $this->assertDatabaseHas('order_items', [
            'id' => $orderItemId,
            'order_id' => $orderId,
            'restaurant_id' => $restaurant->id,
        ]);

        $tenantContext->set($restaurant->id);
        $this->assertTrue(Order::query()->whereKey($orderId)->exists());
        $this->assertTrue(OrderItem::query()->whereKey($orderItemId)->exists());

        $tenantContext->set($otherRestaurant->id);
        $this->assertFalse(Order::query()->whereKey($orderId)->exists());
        $this->assertFalse(OrderItem::query()->whereKey($orderItemId)->exists());

        $this->getJson('/api/v1/public/orders/'.$placedOrder->json('data.order_number').'?token='.$placedOrder->json('data.tracking_token'))
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.product_name', 'Chicken Curry');
    }

    private function createProduct(Restaurant $restaurant, array $attributes = []): MenuProduct
    {
        $category = MenuCategory::factory()->for($restaurant)->create();

        return MenuProduct::factory()
            ->for($restaurant)
            ->for($category, 'category')
            ->create($attributes);
    }

    private function createCart(
        Restaurant $restaurant,
        FulfillmentType $fulfillmentType = FulfillmentType::Takeaway,
        ?RestaurantTable $table = null,
    ): Cart {
        return Cart::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table?->id,
            'fulfillment_type' => $fulfillmentType,
        ]);
    }

    private function placeOrder(Cart $cart, array $attributes = []): TestResponse
    {
        return $this->postJson($this->orderUrl($cart->restaurant), $attributes, [
            'X-Cart-Token' => $cart->token,
        ]);
    }

    private function orderUrl(Restaurant $restaurant): string
    {
        return "/api/v1/public/restaurants/{$restaurant->slug}/orders";
    }

    private function createMember(Restaurant $restaurant, MemberRole $role): User
    {
        $user = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => $role,
            'status' => MemberStatus::Active,
        ]);

        return $user;
    }

    private function authHeaders(User $user): array
    {
        return ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken];
    }
}
