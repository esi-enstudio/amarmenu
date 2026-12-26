<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\KitchenTaskStatus;
use App\Enums\MemberRole;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Cart;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class OrderLifecycleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        RateLimiter::clear(sha1('|127.0.0.1'));
    }

    public function test_restaurant_confirmation_and_kitchen_acceptance_are_separate_transitions(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $waiter = $this->createMember($restaurant, MemberRole::Waiter);
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $order = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $baseUrl = "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}";

        $this->postJson("{$baseUrl}/confirm", [], $this->authHeaders($waiter))
            ->assertOk()
            ->assertJsonPath('data.status', 'confirmed')
            ->assertJsonMissingPath('data.tracking_token');

        $this->postJson("{$baseUrl}/kitchen/accept", [], $this->authHeaders($kitchen))
            ->assertOk()
            ->assertJsonPath('data.status', 'confirmed')
            ->assertJsonPath('data.kitchen_status', 'accepted')
            ->assertJsonMissingPath('data.tracking_token');

        $this->assertDatabaseHas('order_status_histories', [
            'order_id' => $order->id,
            'from_status' => 'placed',
            'to_status' => 'confirmed',
        ]);
    }

    public function test_kitchen_item_preparation_and_partial_serving_follow_valid_transitions(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $waiter = $this->createMember($restaurant, MemberRole::Waiter);
        $order = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $item = $this->createOrderItem($order, quantity: 2);
        $station = KitchenStation::query()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'General Kitchen',
            'is_general' => true,
        ]);
        $task = KitchenTask::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'kitchen_station_id' => $station->id,
            'station_name' => $station->name,
            'status' => 'pending',
        ]);
        $baseUrl = "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}";

        $this->postJson("{$baseUrl}/confirm", [], $this->authHeaders($waiter))->assertOk();
        $this->postJson("{$baseUrl}/kitchen/accept", [], $this->authHeaders($kitchen))->assertOk();

        $this->patchJson(
            "{$baseUrl}/kitchen-tasks/{$task->id}/status",
            ['status' => 'ready'],
            $this->authHeaders($kitchen),
        )->assertUnprocessable();

        $this->patchJson(
            "{$baseUrl}/kitchen-tasks/{$task->id}/status",
            ['status' => 'preparing'],
            $this->authHeaders($kitchen),
        )->assertOk()->assertJsonPath('data.items.0.preparation_status', 'preparing');

        $this->patchJson(
            "{$baseUrl}/kitchen-tasks/{$task->id}/status",
            ['status' => 'ready'],
            $this->authHeaders($kitchen),
        )->assertOk()->assertJsonPath('data.items.0.preparation_status', 'ready');

        $this->patchJson(
            "{$baseUrl}/kitchen-tasks/{$task->id}/status",
            ['status' => 'cancelled'],
            $this->authHeaders($kitchen),
        )->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error');
        $this->assertSame(KitchenTaskStatus::Ready, $task->fresh()->status);

        $this->postJson(
            "{$baseUrl}/items/{$item->id}/servings",
            ['quantity' => 1],
            $this->authHeaders($waiter),
        )->assertOk()
            ->assertJsonPath('data.items.0.served_quantity', 1)
            ->assertJsonPath('data.items.0.serving_status', 'partially_served');

        $this->postJson(
            "{$baseUrl}/items/{$item->id}/servings",
            ['quantity' => 1],
            $this->authHeaders($waiter),
        )->assertOk()
            ->assertJsonPath('data.items.0.served_quantity', 2)
            ->assertJsonPath('data.items.0.serving_status', 'served');
    }

    public function test_item_without_station_assignment_gets_a_general_kitchen_task(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $product = $this->createProduct($restaurant);
        $cart = Cart::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
        ]);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);

        $response = $this->postJson(
            "/api/v1/public/restaurants/{$restaurant->slug}/orders",
            [],
            ['X-Cart-Token' => $cart->token],
        )->assertCreated();

        $this->assertDatabaseHas('kitchen_tasks', [
            'order_id' => $response->json('data.id'),
            'restaurant_id' => $restaurant->id,
            'station_name' => 'General Kitchen',
        ]);
    }

    public function test_item_special_instructions_are_preserved_from_cart_to_order(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant);
        $cartResponse = $this->postJson(
            "/api/v1/public/restaurants/{$restaurant->slug}/cart",
            ['fulfillment_type' => 'takeaway'],
        )->assertCreated();
        $cartToken = $cartResponse->getCookie('amarmenu_cart', false)->getValue();

        $this->postJson(
            "/api/v1/public/restaurants/{$restaurant->slug}/cart/items",
            [
                'product_id' => $product->id,
                'quantity' => 1,
                'special_instructions' => 'No onion, less spicy',
            ],
            ['X-Cart-Token' => $cartToken],
        )->assertCreated()
            ->assertJsonPath('data.items.0.special_instructions', 'No onion, less spicy');

        $order = $this->postJson(
            "/api/v1/public/restaurants/{$restaurant->slug}/orders",
            [],
            ['X-Cart-Token' => $cartToken],
        )->assertCreated()->json('data');

        $this->assertDatabaseHas('order_items', [
            'order_id' => $order['id'],
            'special_instructions' => 'No onion, less spicy',
        ]);
    }

    public function test_order_placement_rejects_totals_that_exceed_the_decimal_order_columns(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant, ['price' => '9999999999.99']);
        $cart = Cart::factory()->for($restaurant)->create();
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 50]);

        $this->postJson(
            "/api/v1/public/restaurants/{$restaurant->slug}/orders",
            [],
            ['X-Cart-Token' => $cart->token],
        )->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'cart');
    }

    public function test_table_cannot_be_released_while_an_order_is_unsettled(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'status' => OrderStatus::Placed,
        ]);
        $url = "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}/status";

        $this->patchJson($url, ['status' => 'available'], $this->authHeaders($manager))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'table_has_unsettled_orders');

        $this->patchJson($url, ['status' => 'cleaning'], $this->authHeaders($manager))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'table_has_unsettled_orders');

        $order->update(['status' => OrderStatus::Cancelled]);

        $this->patchJson($url, ['status' => 'available'], $this->authHeaders($manager))
            ->assertOk()
            ->assertJsonPath('data.status', 'available');

        $completedOrder = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'status' => OrderStatus::Completed,
            'payment_status' => OrderPaymentStatus::Unpaid,
        ]);
        $this->patchJson($url, ['status' => 'available'], $this->authHeaders($manager))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'table_has_unsettled_orders');

        $completedOrder->update(['payment_status' => OrderPaymentStatus::Refunded]);
        $this->patchJson($url, ['status' => 'available'], $this->authHeaders($manager))
            ->assertOk()
            ->assertJsonPath('data.status', 'available');

        $uncleanTable = RestaurantTable::factory()->for($restaurant)->create(['status' => 'occupied']);
        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/tables/{$uncleanTable->id}/status",
            ['status' => 'available'],
            $this->authHeaders($manager),
        )->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'invalid_table_status_transition');
    }

    public function test_order_placement_replays_an_idempotency_key_and_rejects_payload_reuse(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $product = $this->createProduct($restaurant);
        $cart = Cart::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
        ]);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $url = "/api/v1/public/restaurants/{$restaurant->slug}/orders";
        $headers = ['X-Cart-Token' => $cart->token, 'Idempotency-Key' => 'order-request-001'];
        $payload = ['customer_name' => 'Rahim', 'note' => 'No cutlery'];

        $first = $this->postJson($url, $payload, $headers)->assertCreated();
        $trackingToken = $first->json('data.tracking_token');
        $this->assertIsString($trackingToken);
        $this->assertSame(64, strlen($trackingToken));
        $this->postJson($url, $payload, $headers)
            ->assertOk()
            ->assertJsonPath('data.id', $first->json('data.id'))
            ->assertJsonPath('data.tracking_token', $trackingToken);
        $this->postJson($url, ['note' => 'No cutlery', 'customer_name' => 'Rahim'], $headers)
            ->assertOk()
            ->assertJsonPath('data.id', $first->json('data.id'))
            ->assertJsonPath('data.tracking_token', $trackingToken);

        $this->assertSame(1, Order::query()->where('restaurant_id', $restaurant->id)->count());

        $this->postJson($url, ['customer_name' => 'Karim'], $headers)
            ->assertConflict()
            ->assertJsonPath('errors.0.code', 'idempotency_key_reused');
    }

    public function test_cart_token_alone_prevents_duplicate_order_placement_for_legacy_clients(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $product = $this->createProduct($restaurant);
        $cart = Cart::factory()->for($restaurant)->create();
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $url = "/api/v1/public/restaurants/{$restaurant->slug}/orders";
        $first = $this->postJson($url, ['customer_name' => 'Rahim'], [
            'X-Cart-Token' => $cart->token,
        ])->assertCreated();

        $this->postJson($url, ['customer_name' => 'Rahim'], ['X-Cart-Token' => $cart->token])
            ->assertOk()
            ->assertJsonPath('data.id', $first->json('data.id'));

        $this->postJson($url, ['customer_name' => 'Karim'], ['X-Cart-Token' => $cart->token])
            ->assertConflict()
            ->assertJsonPath('errors.0.code', 'idempotency_key_reused');

        $this->assertSame(1, Order::query()->where('restaurant_id', $restaurant->id)->count());
    }

    public function test_staff_cannot_transition_an_order_owned_by_another_restaurant(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $otherOrder = Order::factory()->for($otherRestaurant)->create(['status' => OrderStatus::Placed]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$otherOrder->id}/confirm",
            [],
            $this->authHeaders($manager),
        )->assertNotFound();
    }

    private function createProduct(Restaurant $restaurant, array $attributes = []): MenuProduct
    {
        $category = MenuCategory::factory()->for($restaurant)->create();

        return MenuProduct::factory()->for($restaurant)->for($category, 'category')->create($attributes);
    }

    private function createOrderItem(Order $order, int $quantity): OrderItem
    {
        return $order->items()->create([
            'restaurant_id' => $order->restaurant_id,
            'product_name' => 'Chicken Curry',
            'quantity' => $quantity,
            'unit_price' => '100.00',
            'line_total' => number_format(100 * $quantity, 2, '.', ''),
        ]);
    }

    private function createMember(Restaurant $restaurant, MemberRole $role): User
    {
        $user = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => $role,
        ]);

        return $user;
    }

    private function authHeaders(User $user): array
    {
        Auth::forgetGuards();

        return ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken];
    }
}
