<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\KitchenTaskStatus;
use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Cart;
use App\Models\CounterPayment;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\PaymentAllocation;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Notifications\OrderPlaced;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class OrderWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        RateLimiter::clear(sha1('|127.0.0.1'));
    }

    public function test_placing_an_order_notifies_every_active_owner_and_lists_the_notification(): void
    {
        $owner = User::factory()->create();
        $coOwner = User::factory()->create();
        $manager = User::factory()->create();
        $inactiveOwner = User::factory()->create();
        $otherOwner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Spice House']);
        $otherRestaurant = Restaurant::factory()->active()->create();
        $this->addMembership($owner, $restaurant);
        $this->addMembership($coOwner, $restaurant);
        $this->addMembership($manager, $restaurant, MemberRole::Manager);
        $this->addMembership($inactiveOwner, $restaurant, MemberRole::Owner, MemberStatus::Inactive);
        $this->addMembership($otherOwner, $otherRestaurant);

        $table = RestaurantTable::factory()->for($restaurant)->create(['name' => 'Table 4']);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'name' => 'Chicken Curry',
            'price' => '150.00',
        ]);
        $cart = Cart::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
        ]);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 2]);

        $response = $this->postJson("/api/v1/public/restaurants/{$restaurant->slug}/orders", [
            'customer_name' => 'Rahim',
        ], ['X-Cart-Token' => $cart->token])->assertCreated();
        $orderId = $response->json('data.id');
        $orderNumber = $response->json('data.order_number');

        $this->assertSame(1, $owner->notifications()->count());
        $this->assertSame(1, $coOwner->notifications()->count());
        $this->assertSame(0, $manager->notifications()->count());
        $this->assertSame(0, $inactiveOwner->notifications()->count());
        $this->assertSame(0, $otherOwner->notifications()->count());

        $notification = $owner->notifications()->firstOrFail();
        $this->assertSame(OrderPlaced::class, $notification->type);
        $this->assertSame('order.placed', $notification->data['type']);
        $this->assertSame($orderId, $notification->data['order_id']);
        $this->assertSame($orderNumber, $notification->data['order_number']);
        $this->assertSame('Spice House', $notification->data['restaurant_name']);
        $this->assertSame('dine_in', $notification->data['fulfillment_type']);
        $this->assertSame('Table 4', $notification->data['table_name']);
        $this->assertSame(2, $notification->data['items_count']);
        $this->assertSame('300.00', $notification->data['total']);
        $this->assertSame('BDT', $notification->data['currency']);
        $this->assertSame('placed', $notification->data['status']);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/notifications",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.items.0.type', 'order.placed')
            ->assertJsonPath('data.items.0.order_id', $orderId)
            ->assertJsonPath('data.items.0.order_number', $orderNumber)
            ->assertJsonPath('data.items.0.table_name', 'Table 4')
            ->assertJsonPath('data.items.0.items_count', 2)
            ->assertJsonPath('data.items.0.total', '300.00');

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/summary",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.placed_count', 1);
    }

    public function test_staff_can_transition_order_status_with_role_and_tenant_checks(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);

        $order = Order::factory()->for($restaurant)->create([
            'status' => OrderStatus::Placed,
            'customer_name' => 'Rahim',
        ]);
        $otherOrder = Order::factory()->for($otherRestaurant)->create([
            'status' => OrderStatus::Placed,
        ]);

        $url = "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/status";

        $this->patchJson($url, ['status' => 'preparing'], $this->authHeaders($kitchen))
            ->assertForbidden();

        $this->patchJson($url, ['status' => 'preparing'], $this->authHeaders($cashier))
            ->assertForbidden();

        $this->patchJson($url, ['status' => 'preparing'], $this->authHeaders($manager))
            ->assertOk()
            ->assertJsonPath('data.status', 'preparing');
        $this->assertDatabaseHas('audit_logs', [
            'restaurant_id' => $restaurant->id,
            'action' => 'order.status_updated',
            'entity_type' => Order::class,
            'entity_id' => $order->id,
        ]);

        $this->patchJson($url, ['status' => 'ready'], $this->authHeaders($manager))
            ->assertOk()
            ->assertJsonPath('data.status', 'ready');

        $this->patchJson($url, ['status' => 'served'], $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.status', 'served');

        $this->patchJson($url, ['status' => 'preparing'], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'invalid_status_transition');

        $this->patchJson($url, [
            'status' => 'cancelled',
            'reason' => 'Customer requested cancellation.',
            'request_source' => 'customer_request',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'invalid_order_cancellation');

        $this->patchJson($url, ['status' => 'not-a-status'], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'status');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$otherOrder->id}/status",
            ['status' => 'preparing'],
            $this->authHeaders($owner),
        )->assertNotFound();

        $this->patchJson(
            "/api/v1/restaurants/{$otherRestaurant->id}/orders/{$otherOrder->id}/status",
            ['status' => 'preparing'],
            $this->authHeaders($owner),
        )->assertForbidden();

        $this->patchJson(
            "/api/v1/restaurants/{$otherRestaurant->id}/orders/{$otherOrder->id}/status",
            ['status' => 'preparing'],
            $this->authHeaders($otherOwner),
        )->assertOk();

        $this->patchJson($url, [
            'status' => 'cancelled',
            'reason' => 'Customer no longer needs the order.',
            'request_source' => 'customer_request',
        ], $this->authHeaders($owner))
            ->assertUnprocessable();

        $cancellable = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$cancellable->id}/status",
            [
                'status' => 'cancelled',
                'reason' => 'Customer no longer needs the order.',
                'request_source' => 'customer_request',
            ],
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');
    }

    public function test_reject_requires_a_reason_and_is_limited_to_placed_and_confirmed(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);
        $placedOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $preparingOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Preparing]);
        $otherOrder = Order::factory()->for($otherRestaurant)->create(['status' => OrderStatus::Placed]);
        $url = "/api/v1/restaurants/{$restaurant->id}/orders/{$placedOrder->id}/reject";

        $this->postJson($url, [], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'reason');
        $this->assertSame(OrderStatus::Placed, $placedOrder->fresh()->status);

        $this->postJson($url, [
            'reason' => '   ',
            'request_source' => 'staff_decision',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'reason');

        $this->postJson($url, [
            'reason' => 'The restaurant cannot fulfill this order.',
            'request_source' => 'unknown',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'request_source');

        $this->postJson($url, [
            'reason' => str_repeat('x', 2001),
            'request_source' => 'staff_decision',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'reason');

        $this->postJson($url, [
            'reason' => 'The restaurant cannot fulfill this order.',
            'request_source' => 'staff_decision',
        ], $this->authHeaders($kitchen))->assertForbidden();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$otherOrder->id}/reject",
            ['reason' => 'The restaurant cannot fulfill this order.', 'request_source' => 'staff_decision'],
            $this->authHeaders($owner),
        )->assertNotFound();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$preparingOrder->id}/reject",
            ['reason' => 'The restaurant cannot fulfill this order.', 'request_source' => 'staff_decision'],
            $this->authHeaders($owner),
        )->assertUnprocessable();
        $this->assertSame(OrderStatus::Preparing, $preparingOrder->fresh()->status);

        $table = RestaurantTable::factory()->for($restaurant)->create();
        $billedOrder = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Placed,
            'subtotal' => '10.00',
            'total' => '10.00',
        ]);
        $bill = TableBill::factory()->forTable($table)->create(['created_by' => $owner->id]);
        TableBillOrder::factory()->forBillAndOrder($bill, $billedOrder)->create([
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
        ]);
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$billedOrder->id}/reject",
            ['reason' => 'The restaurant cannot fulfill this order.', 'request_source' => 'staff_decision'],
            $this->authHeaders($owner),
        )->assertUnprocessable();
        $this->assertSame(OrderStatus::Placed, $billedOrder->fresh()->status);

        $this->postJson($url, [
            'reason' => 'The restaurant cannot fulfill this order.',
            'request_source' => 'staff_decision',
        ], $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected');
    }

    public function test_cancel_requires_a_reason_and_is_blocked_after_serving_bill_or_payment(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $url = static fn (Order $order): string => "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/status";
        $plainOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);

        $this->patchJson($url($plainOrder), ['status' => 'cancelled'], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'reason');
        $this->assertSame(OrderStatus::Placed, $plainOrder->fresh()->status);

        $this->patchJson($url($plainOrder), [
            'status' => 'cancelled',
            'reason' => 'Customer requested cancellation.',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'request_source');

        $servedOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Ready]);
        $servedOrder->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'Chicken Curry',
            'quantity' => 1,
            'unit_price' => '10.00',
            'line_total' => '10.00',
            'served_quantity' => 1,
        ]);
        $this->patchJson($url($servedOrder), [
            'status' => 'cancelled',
            'reason' => 'Customer requested cancellation.',
            'request_source' => 'customer_request',
        ], $this->authHeaders($owner))->assertUnprocessable();
        $this->assertSame(OrderStatus::Ready, $servedOrder->fresh()->status);

        $table = RestaurantTable::factory()->for($restaurant)->create();
        $billedOrder = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Placed,
            'subtotal' => '10.00',
            'total' => '10.00',
        ]);
        $bill = TableBill::factory()->forTable($table)->create(['created_by' => $owner->id]);
        $billOrder = TableBillOrder::factory()->forBillAndOrder($bill, $billedOrder)->create([
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
        ]);
        $this->patchJson($url($billedOrder), [
            'status' => 'cancelled',
            'reason' => 'Customer requested cancellation.',
            'request_source' => 'customer_request',
        ], $this->authHeaders($owner))->assertUnprocessable();
        $this->assertSame(OrderStatus::Placed, $billedOrder->fresh()->status);

        $paidOrder = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Placed,
            'subtotal' => '10.00',
            'total' => '10.00',
        ]);
        $paidBillOrder = TableBillOrder::factory()->forBillAndOrder($bill, $paidOrder)->create([
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
        ]);
        $payment = CounterPayment::query()->create([
            'restaurant_id' => $restaurant->id,
            'table_bill_id' => $bill->id,
            'restaurant_table_id' => $table->id,
            'currency' => $restaurant->currency,
            'method' => 'cash',
            'amount' => '5.00',
            'idempotency_key' => 'cancel-test-payment',
            'request_hash' => hash('sha256', 'cancel-test-payment'),
            'recorded_by' => $owner->id,
            'recorded_by_name' => $owner->name,
        ]);
        PaymentAllocation::query()->create([
            'counter_payment_id' => $payment->id,
            'table_bill_order_id' => $paidBillOrder->id,
            'order_id' => $paidOrder->id,
            'restaurant_id' => $restaurant->id,
            'table_bill_id' => $bill->id,
            'restaurant_table_id' => $table->id,
            'currency' => $restaurant->currency,
            'amount' => '5.00',
        ]);
        $this->assertDatabaseHas('table_bill_orders', ['id' => $billOrder->id]);
        $this->assertDatabaseHas('payment_allocations', ['order_id' => $paidOrder->id]);

        $this->patchJson($url($paidOrder), [
            'status' => 'cancelled',
            'reason' => 'Customer requested cancellation.',
            'request_source' => 'customer_request',
        ], $this->authHeaders($owner))->assertUnprocessable();
        $this->assertSame(OrderStatus::Placed, $paidOrder->fresh()->status);

        $paidWithoutAllocationOrder = Order::factory()->for($restaurant)->create([
            'status' => OrderStatus::Placed,
            'payment_status' => OrderPaymentStatus::Paid,
        ]);
        $this->patchJson($url($paidWithoutAllocationOrder), [
            'status' => 'cancelled',
            'reason' => 'Customer requested cancellation.',
            'request_source' => 'customer_request',
        ], $this->authHeaders($owner))->assertUnprocessable();
        $this->assertSame(OrderStatus::Placed, $paidWithoutAllocationOrder->fresh()->status);
    }

    public function test_order_exception_actions_record_actor_reason_and_request_source(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $rejectedOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Confirmed]);
        $cancelledOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $headers = $this->authHeaders($owner);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$rejectedOrder->id}/reject",
            ['reason' => 'The requested item is unavailable.', 'request_source' => 'staff_decision'],
            $headers,
        )->assertOk();

        $rejectionHistory = OrderStatusHistory::query()
            ->where('order_id', $rejectedOrder->id)
            ->firstOrFail();
        $this->assertSame($owner->id, $rejectionHistory->actor_id);
        $this->assertSame('confirmed', $rejectionHistory->from_status);
        $this->assertSame('rejected', $rejectionHistory->to_status);
        $this->assertSame([
            'reason' => 'The requested item is unavailable.',
            'request_source' => 'staff_decision',
        ], $rejectionHistory->metadata);
        $this->assertDatabaseHas('audit_logs', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'action' => 'order.status_updated',
            'entity_id' => $rejectedOrder->id,
            'metadata->reason' => 'The requested item is unavailable.',
            'metadata->request_source' => 'staff_decision',
        ]);
        $this->assertSame(
            [],
            RealtimeOutboxEvent::query()
                ->where('event_type', 'order.rejected')
                ->where('aggregate_id', $rejectedOrder->id)
                ->firstOrFail()
                ->payload,
        );

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$cancelledOrder->id}/status",
            [
                'status' => 'cancelled',
                'reason' => 'Customer changed their mind.',
                'request_source' => 'customer_request',
            ],
            $headers,
        )->assertOk()->assertJsonPath('data.status', 'cancelled');

        $cancellationHistory = OrderStatusHistory::query()
            ->where('order_id', $cancelledOrder->id)
            ->firstOrFail();
        $this->assertSame($owner->id, $cancellationHistory->actor_id);
        $this->assertSame([
            'reason' => 'Customer changed their mind.',
            'request_source' => 'customer_request',
        ], $cancellationHistory->metadata);
        $this->assertSame(
            [],
            RealtimeOutboxEvent::query()
                ->where('event_type', 'order.cancelled')
                ->where('aggregate_id', $cancelledOrder->id)
                ->firstOrFail()
                ->payload,
        );

        $completedOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Completed]);
        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$completedOrder->id}/status",
            [
                'status' => 'cancelled',
                'reason' => 'Customer changed their mind.',
                'request_source' => 'customer_request',
            ],
            $headers,
        )->assertUnprocessable();
        $this->assertSame(OrderStatus::Completed, $completedOrder->fresh()->status);
    }

    public function test_orders_summary_counts_only_placed_orders_for_the_tenant(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);

        Order::factory()->for($restaurant)->count(2)->create(['status' => OrderStatus::Placed]);
        Order::factory()->for($restaurant)->create(['status' => OrderStatus::Preparing]);
        Order::factory()->for($restaurant)->create(['status' => OrderStatus::Served]);
        Order::factory()->for($otherRestaurant)->create(['status' => OrderStatus::Placed]);

        $url = "/api/v1/restaurants/{$restaurant->id}/orders/summary";
        $this->getJson($url, $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.placed_count', 2);
        $this->getJson($url, $this->authHeaders($kitchen))
            ->assertOk()
            ->assertJsonPath('data.placed_count', 2);

        $placedOrder = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('status', OrderStatus::Placed->value)
            ->whereNull('opened_at')
            ->orderBy('id')
            ->firstOrFail();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$placedOrder->id}",
            $this->authHeaders($owner),
        )->assertOk();
        $this->assertNull($placedOrder->fresh()->opened_at);
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$placedOrder->id}/open",
            [],
            $this->authHeaders($owner),
        )->assertOk();
        $this->assertNotNull($placedOrder->fresh()->opened_at);

        $this->getJson($url, $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.placed_count', 1);

        $otherPlacedOrder = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('status', OrderStatus::Placed->value)
            ->whereNull('opened_at')
            ->firstOrFail();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$otherPlacedOrder->id}",
            $this->authHeaders($owner),
        )->assertOk();
        $this->assertNull($otherPlacedOrder->fresh()->opened_at);
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$otherPlacedOrder->id}/open",
            [],
            $this->authHeaders($owner),
        )->assertOk();
        $this->getJson($url, $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.placed_count', 0);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$placedOrder->id}",
            $this->authHeaders($owner),
        )->assertOk();
        $this->getJson($url, $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.placed_count', 0);

        $this->getJson($url, $this->authHeaders($otherOwner))->assertForbidden();
        $this->getJson($url, [
            ...$this->authHeaders($owner),
            'X-Restaurant-Id' => $otherRestaurant->id,
        ])->assertForbidden();
    }

    public function test_dashboard_overview_aggregates_tenant_orders_beyond_the_first_page(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['timezone' => 'Asia/Dhaka', 'currency' => 'BDT']);
        $otherRestaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $waiter = $this->createMember($restaurant, MemberRole::Waiter);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);

        $localNow = CarbonImmutable::now('Asia/Dhaka');
        $todayAt = $localNow->startOfDay()->addHours(10)->utc();
        $yesterdayAt = $todayAt->subDay();
        $statuses = [
            OrderStatus::Placed,
            OrderStatus::Confirmed,
            OrderStatus::Preparing,
            OrderStatus::Ready,
            OrderStatus::Served,
            OrderStatus::Completed,
            OrderStatus::Rejected,
            OrderStatus::Cancelled,
        ];
        $placedOrders = [];
        for ($index = 0; $index < 25; $index++) {
            $status = $statuses[$index % count($statuses)];
            $total = 100 + $index;
            $placedAt = $index === 24 ? $yesterdayAt : $todayAt->addMinutes($index);
            Order::factory()->for($restaurant)->create([
                'status' => $status,
                'currency' => 'BDT',
                'subtotal' => number_format($total, 2, '.', ''),
                'total' => number_format($total, 2, '.', ''),
                'placed_at' => $placedAt,
            ]);
            $placedOrders[] = ['status' => $status, 'total' => $total, 'today' => $index < 24];
        }
        Order::factory()->for($otherRestaurant)->create([
            'status' => OrderStatus::Placed,
            'total' => '999.00',
            'placed_at' => $todayAt,
        ]);

        $revenueEligible = collect($placedOrders)->reject(
            fn (array $order): bool => in_array(
                $order['status'],
                [OrderStatus::Rejected, OrderStatus::Cancelled],
                true,
            ),
        );
        $todayOrders = collect($placedOrders)->where('today', true);
        $todayRevenue = $todayOrders
            ->reject(
                fn (array $order): bool => in_array(
                    $order['status'],
                    [OrderStatus::Rejected, OrderStatus::Cancelled],
                    true,
                ),
            )
            ->sum('total');
        $average = $revenueEligible->avg('total');
        $placedCount = collect($placedOrders)->where('status', OrderStatus::Placed)->count();

        $headers = $this->authHeaders($owner);
        $response = $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders/overview", $headers)
            ->assertOk()
            ->assertJsonPath('data.total_orders', 25)
            ->assertJsonPath('data.today_orders', 24)
            ->assertJsonPath('data.non_cancelled_count', $revenueEligible->count())
            ->assertJsonPath('data.pending_count', $placedCount)
            ->assertJsonPath('data.status_counts.placed', $placedCount)
            ->assertJsonPath('data.status_counts.cancelled', collect($placedOrders)->where('status', OrderStatus::Cancelled)->count())
            ->assertJsonCount(7, 'data.day_counts')
            ->assertJsonPath('data.day_counts.6.count', 24)
            ->assertJsonPath('data.day_counts.5.count', 1)
            ->assertJsonCount(20, 'data.recent_orders')
            ->assertJsonPath('data.recent_orders.0.total', '123.00');

        $this->assertEqualsWithDelta($todayRevenue, (float) $response->json('data.today_revenue'), 0.001);
        $this->assertEqualsWithDelta($average, (float) $response->json('data.average_order_value'), 0.001);

        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders/overview", $this->authHeaders($waiter))
            ->assertOk()
            ->assertJsonPath('data.total_orders', 25);
        $this->getJson("/api/v1/restaurants/{$restaurant->id}/orders/overview", $this->authHeaders($otherOwner))
            ->assertForbidden();
    }

    public function test_legacy_completion_requires_full_payment_and_fully_served_items(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $unpaidOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Served]);
        $url = "/api/v1/restaurants/{$restaurant->id}/orders/{$unpaidOrder->id}/status";

        $this->patchJson($url, ['status' => 'completed'], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'completion_requirements_not_met');

        $paidButUnservedOrder = Order::factory()->for($restaurant)->create([
            'status' => OrderStatus::Served,
            'kitchen_status' => KitchenAcceptanceStatus::Accepted,
            'payment_status' => OrderPaymentStatus::Paid,
        ]);
        $item = $paidButUnservedOrder->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'Chicken Curry',
            'quantity' => 1,
            'unit_price' => '100.00',
            'line_total' => '100.00',
            'served_quantity' => 0,
        ]);
        $station = KitchenStation::query()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'General Kitchen',
            'is_general' => true,
            'is_active' => true,
        ]);
        KitchenTask::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $paidButUnservedOrder->id,
            'order_item_id' => $item->id,
            'kitchen_station_id' => $station->id,
            'station_name' => $station->name,
            'status' => KitchenTaskStatus::Ready,
        ]);
        $url = "/api/v1/restaurants/{$restaurant->id}/orders/{$paidButUnservedOrder->id}/status";

        $this->patchJson($url, ['status' => 'completed'], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'completion_requirements_not_met');

        $item->update(['served_quantity' => 1]);
        $this->patchJson($url, ['status' => 'completed'], $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');
    }

    private function addMembership(
        User $user,
        Restaurant $restaurant,
        MemberRole $role = MemberRole::Owner,
        MemberStatus $status = MemberStatus::Active,
    ): void {
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => $role,
            'status' => $status,
        ]);
    }

    private function createMember(Restaurant $restaurant, MemberRole $role): User
    {
        $user = User::factory()->create();
        $this->addMembership($user, $restaurant, $role);

        return $user;
    }

    private function authHeaders(User $user): array
    {
        Auth::forgetGuards();

        return ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken];
    }
}
