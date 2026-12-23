<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\MemberRole;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RestaurantTableStatus;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class TableBillTest extends TestCase
{
    use RefreshDatabase;

    public function test_owner_can_create_one_bill_for_multiple_same_table_orders_without_changing_lifecycle(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $firstOrder = $this->createDineInOrder($restaurant, $table, '10.10');
        $secondOrder = $this->createDineInOrder($restaurant, $table, '20.20');

        $response = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => [$firstOrder->id, $secondOrder->id]],
            $this->authHeaders($owner),
        )
            ->assertCreated()
            ->assertJsonPath('data.status', 'open')
            ->assertJsonPath('data.currency', 'BDT')
            ->assertJsonPath('data.total', '30.30')
            ->assertJsonPath('data.paid_amount', '0.00')
            ->assertJsonPath('data.due_amount', '30.30')
            ->assertJsonMissingPath('data.orders')
            ->assertJsonPath('data.orders_count', 2);

        $billId = $response->json('data.id');
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonFragment(['order_id' => $firstOrder->id]);
        $this->assertSame(OrderStatus::Served, $firstOrder->fresh()->status);
        $this->assertSame(OrderPaymentStatus::Unpaid, $firstOrder->fresh()->payment_status);
        $this->assertSame(OrderStatus::Served, $secondOrder->fresh()->status);
        $this->assertSame(OrderPaymentStatus::Unpaid, $secondOrder->fresh()->payment_status);
        $this->assertDatabaseHas('table_bill_orders', ['order_id' => $firstOrder->id]);
        $this->assertDatabaseHas('table_bill_orders', ['order_id' => $secondOrder->id]);
        $this->assertSame(RestaurantTableStatus::PaymentPending, $table->fresh()->status);
    }

    public function test_order_can_be_appended_once_and_distinct_bills_can_share_a_table(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $firstOrder = $this->createDineInOrder($restaurant, $table, '10.00');
        $secondOrder = $this->createDineInOrder($restaurant, $table, '20.00');
        $thirdOrder = $this->createDineInOrder($restaurant, $table, '30.00');
        $headers = $this->authHeaders($owner);

        $billId = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => [$firstOrder->id]],
            $headers,
        )->assertCreated()->json('data.id');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders",
            ['order_ids' => [$secondOrder->id]],
            $headers,
        )
            ->assertOk()
            ->assertJsonPath('data.total', '30.00')
            ->assertJsonPath('data.due_amount', '30.00')
            ->assertJsonPath('data.orders_count', 2)
            ->assertJsonMissingPath('data.orders');

        $otherBill = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => [$thirdOrder->id]],
            $headers,
        )->assertCreated();

        $this->assertNotSame($billId, $otherBill->json('data.id'));
        $this->assertSame(2, TableBill::query()->where('restaurant_id', $restaurant->id)->count());
        $this->assertSame(2, TableBillOrder::query()->where('table_bill_id', $billId)->count());
    }

    public function test_bill_summary_preserves_exact_decimal_totals_for_fractional_order_amounts(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $firstOrder = $this->createDineInOrder($restaurant, $table, '0.10');
        $secondOrder = $this->createDineInOrder($restaurant, $table, '0.20');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => [$firstOrder->id, $secondOrder->id]],
            $this->authHeaders($owner),
        )
            ->assertCreated()
            ->assertJsonPath('data.total', '0.30')
            ->assertJsonPath('data.subtotal', '0.30');
    }

    public function test_order_cannot_be_assigned_to_a_second_bill_or_twice_to_the_same_bill(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $headers = $this->authHeaders($owner);
        $path = "/api/v1/restaurants/{$restaurant->id}/table-bills";
        $billId = $this->postJson($path, [
            'table_id' => $table->id,
            'order_ids' => [$order->id],
        ], $headers)->assertCreated()->json('data.id');

        $this->postJson($path, [
            'table_id' => $table->id,
            'order_ids' => [$order->id],
        ], $headers)->assertConflict();

        $this->postJson(
            "{$path}/{$billId}/orders",
            ['order_ids' => [$order->id]],
            $headers,
        )->assertConflict();

        $this->assertSame(1, TableBillOrder::query()->where('order_id', $order->id)->count());
    }

    public function test_only_unpaid_eligible_dine_in_orders_can_be_billed(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $headers = $this->authHeaders($owner);
        $invalidOrders = [
            $this->createDineInOrder($restaurant, $table, '10.00', OrderStatus::Completed),
            $this->createDineInOrder($restaurant, $table, '10.00', OrderStatus::Rejected),
            $this->createDineInOrder($restaurant, $table, '10.00', OrderStatus::Cancelled),
            $this->createDineInOrder($restaurant, $table, '10.00', OrderStatus::Served, OrderPaymentStatus::Paid),
            $this->createDineInOrder(
                $restaurant,
                $table,
                '10.00',
                OrderStatus::Served,
                OrderPaymentStatus::PartiallyPaid,
            ),
            $this->createDineInOrder($restaurant, $otherTable, '10.00'),
            $this->createDineInOrder($restaurant, $table, '10.00', OrderStatus::Served, null, 'USD'),
            Order::factory()->for($restaurant)->create([
                'fulfillment_type' => FulfillmentType::Takeaway,
                'status' => OrderStatus::Served,
            ]),
        ];

        foreach ($invalidOrders as $order) {
            $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills",
                ['table_id' => $table->id, 'order_ids' => [$order->id]],
                $headers,
            )->assertUnprocessable();
        }

        $this->assertSame(0, TableBill::query()->count());
    }

    public function test_bill_total_cannot_exceed_decimal_database_range(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $orders = [
            $this->createDineInOrder($restaurant, $table, '9999999999.99'),
            $this->createDineInOrder($restaurant, $table, '0.01'),
        ];

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => array_map(static fn (Order $order): string => $order->id, $orders)],
            $this->authHeaders($owner),
        )->assertUnprocessable();

        $this->assertSame(0, TableBill::query()->count());
        $this->assertSame(0, TableBillOrder::query()->count());
    }

    public function test_bill_routes_are_restricted_to_owner_manager_and_cashier(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $ownerBillId = null;

        foreach ([MemberRole::Owner, MemberRole::Manager, MemberRole::Cashier] as $role) {
            $staff = $this->createMember($restaurant, $role);
            $order = $this->createDineInOrder($restaurant, $table, '10.00');
            $billId = $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills",
                ['table_id' => $table->id, 'order_ids' => [$order->id]],
                $this->authHeaders($staff),
            )->assertCreated()->json('data.id');
            $this->getJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}",
                $this->authHeaders($staff),
            )->assertOk();
            if ($role === MemberRole::Owner) {
                $ownerBillId = $billId;
            }
        }

        $secondOrder = $this->createDineInOrder($restaurant, $table, '15.00');
        foreach ([MemberRole::Waiter, MemberRole::Kitchen] as $role) {
            $staff = $this->createMember($restaurant, $role);
            $headers = $this->authHeaders($staff);
            $this->getJson("/api/v1/restaurants/{$restaurant->id}/table-bills", $headers)
                ->assertForbidden();
            $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills",
                ['table_id' => $table->id, 'order_ids' => [$secondOrder->id]],
                $headers,
            )->assertForbidden();
            $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills/{$ownerBillId}/orders",
                ['order_ids' => [$secondOrder->id]],
                $headers,
            )->assertForbidden();
        }
    }

    public function test_bill_reads_and_order_selection_are_tenant_scoped_and_cursor_paginated(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $otherOrder = $this->createDineInOrder($otherRestaurant, $otherTable, '10.00');
        $headers = $this->authHeaders($owner);

        $this->getJson("/api/v1/restaurants/{$otherRestaurant->id}/table-bills", $headers)
            ->assertForbidden();
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => [$otherOrder->id]],
            $headers,
        )->assertUnprocessable();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/eligible-orders?table_id={$otherTable->id}",
            $headers,
        )->assertNotFound();

        foreach (range(1, 2) as $index) {
            $order = $this->createDineInOrder($restaurant, $table, "{$index}.00");
            $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills",
                ['table_id' => $table->id, 'order_ids' => [$order->id]],
                $headers,
            )->assertCreated();
        }

        $firstPage = $this->getJson("/api/v1/restaurants/{$restaurant->id}/table-bills?per_page=1", $headers)
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.has_more', true)
            ->assertJsonPath('data.0.orders_count', 1)
            ->assertJsonMissingPath('data.0.orders');
        $cursor = $firstPage->json('meta.next_cursor');

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills?per_page=1&cursor=".urlencode($cursor),
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.has_more', false);
    }

    public function test_bill_detail_returns_a_compact_summary_and_paginated_order_memberships(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);
        $orders = collect(range(1, 3))
            ->map(fn (int $index): Order => $this->createDineInOrder($restaurant, $table, "{$index}.00"))
            ->all();
        $headers = $this->authHeaders($owner);
        $bill = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            [
                'table_id' => $table->id,
                'order_ids' => array_map(static fn (Order $order): string => $order->id, $orders),
            ],
            $headers,
        )->assertCreated()
            ->assertJsonMissingPath('data.orders')
            ->assertJsonPath('data.orders_count', 3);
        $billId = $bill->json('data.id');

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}",
            $headers,
        )
            ->assertOk()
            ->assertJsonMissingPath('data.orders')
            ->assertJsonPath('data.total', '6.00')
            ->assertJsonPath('data.due_amount', '6.00')
            ->assertJsonPath('data.orders_count', 3);

        $firstPage = $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders?per_page=1",
            $headers,
        )
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.has_more', true);

        $otherBillId = $this->postJson(
            "/api/v1/restaurants/{$otherRestaurant->id}/table-bills",
            [
                'table_id' => $otherTable->id,
                'order_ids' => [$this->createDineInOrder($otherRestaurant, $otherTable, '5.00')->id],
            ],
            $this->authHeaders($otherOwner),
        )->assertCreated()->json('data.id');
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$otherBillId}/orders",
            $this->authHeaders($owner),
        )->assertNotFound();

        $waiter = $this->createMember($restaurant, MemberRole::Waiter);
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders",
            $this->authHeaders($waiter),
        )->assertForbidden();

        $cursor = $firstPage->json('meta.next_cursor');
        $secondPage = $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders?per_page=1&cursor=".urlencode($cursor),
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.has_more', true);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders?per_page=1&cursor=".urlencode($secondPage->json('meta.next_cursor')),
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.has_more', false);
    }

    private function createDineInOrder(
        Restaurant $restaurant,
        RestaurantTable $table,
        string $total,
        OrderStatus $status = OrderStatus::Served,
        ?OrderPaymentStatus $paymentStatus = OrderPaymentStatus::Unpaid,
        ?string $currency = null,
    ): Order {
        return Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => $status,
            'payment_status' => $paymentStatus ?? OrderPaymentStatus::Unpaid,
            'currency' => $currency ?? $restaurant->currency,
            'subtotal' => $total,
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => $total,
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

    /**
     * @return array{Authorization:string}
     */
    private function authHeaders(User $user): array
    {
        Auth::forgetGuards();

        return ['Authorization' => 'Bearer '.$user->createToken('test')->plainTextToken];
    }
}
