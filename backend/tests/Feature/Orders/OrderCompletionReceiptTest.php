<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\KitchenTaskStatus;
use App\Enums\MemberRole;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\User;
use App\Support\DecimalAmount;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class OrderCompletionReceiptTest extends TestCase
{
    use RefreshDatabase;

    public function test_dine_in_order_cannot_complete_without_a_settled_table_bill(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
        ]);
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'payment_status' => OrderPaymentStatus::Paid,
            'subtotal' => '10.00',
            'total' => '10.00',
        ]);
        $order->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'Tea',
            'quantity' => 1,
            'served_quantity' => 1,
            'unit_price' => '10.00',
            'line_total' => '10.00',
        ]);

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/status",
            ['status' => OrderStatus::Completed->value],
            $this->authHeaders($owner),
        )
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'completion_requirements_not_met');

        $this->assertSame(OrderStatus::Served, $order->fresh()->status);
    }

    public function test_completion_requires_a_zero_bill_balance_and_no_pending_or_approved_refund(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createServedOrder($restaurant, $table, '10.00');
        $otherOrder = $this->createServedOrder($restaurant, $table, '20.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order, $otherOrder]);

        $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');
        $this->complete($restaurant, $owner, $order)->assertUnprocessable();

        $this->recordPayment($restaurant, $billId, $cashier, $otherOrder, '20.00');
        $allocationId = DB::table('payment_allocations')
            ->where('order_id', $order->id)
            ->value('id');
        $refundRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '1.00',
                'reason' => 'Refund is awaiting review',
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'phase5-pending-refund'],
        )->assertCreated();

        $this->complete($restaurant, $owner, $order)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'completion_requirements_not_met');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequest->json('data.id')}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();
        $this->complete($restaurant, $owner, $order)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'completion_requirements_not_met');

        $this->assertSame(OrderStatus::Served, $order->fresh()->status);
        $this->assertSame('settled', TableBill::query()->findOrFail($billId)->status);
    }

    public function test_pending_kitchen_work_blocks_completion_even_if_item_is_marked_served(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createServedOrder($restaurant, $table, '10.00', KitchenTaskStatus::Preparing);
        $billId = $this->createBill($restaurant, $table, $owner, [$order]);
        $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');

        $this->complete($restaurant, $owner, $order)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'completion_requirements_not_met');

        $this->assertSame(OrderStatus::Served, $order->fresh()->status);
    }

    public function test_completion_creates_one_immutable_receipt_and_sale_recognition(): void
    {
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Saffron House']);
        $table = RestaurantTable::factory()->for($restaurant)->create(['name' => 'Table 7']);
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createServedOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order]);
        $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');

        $this->complete($restaurant, $owner, $order)
            ->assertOk()
            ->assertJsonPath('data.status', OrderStatus::Completed->value);

        $this->assertDatabaseCount('order_receipts', 1);
        $this->assertDatabaseCount('sale_recognitions', 1);
        $receipt = DB::table('order_receipts')->first();
        $this->assertNotNull($receipt);
        $snapshot = json_decode($receipt->snapshot, true, flags: JSON_THROW_ON_ERROR);
        $this->assertSame('Saffron House', $snapshot['restaurant_name']);
        $this->assertSame('Table 7', $snapshot['table_name']);
        $this->assertSame('10.00', $snapshot['total']);

        $publicReceiptResponse = $this->getJson(
            "/api/v1/public/orders/{$order->order_number}/receipt?token={$order->tracking_token}",
        )
            ->assertOk()
            ->assertJsonPath('data.receipt_number', $receipt->receipt_number)
            ->assertJsonPath('data.snapshot.total', '10.00')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringContainsString('no-store', (string) $publicReceiptResponse->headers->get('Cache-Control'));

        $invalidPublicReceiptResponse = $this->getJson(
            "/api/v1/public/orders/{$order->order_number}/receipt?token=wrong-token",
        )
            ->assertNotFound()
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringContainsString('no-store', (string) $invalidPublicReceiptResponse->headers->get('Cache-Control'));
        $otherOrder = Order::factory()->for(Restaurant::factory()->active()->create())->create([
            'status' => OrderStatus::Completed,
            'fulfillment_type' => FulfillmentType::Takeaway,
        ]);
        $this->getJson(
            "/api/v1/public/orders/{$otherOrder->order_number}/receipt?token={$order->tracking_token}",
        )->assertNotFound();

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/receipt",
            $this->authHeaders($owner),
        )->assertOk()->assertJsonPath('data.id', $receipt->id);
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders",
            $this->authHeaders($kitchen),
        )
            ->assertOk()
            ->assertJsonMissingPath('data.0.tracking_token');
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}",
            $this->authHeaders($kitchen),
        )
            ->assertOk()
            ->assertJsonMissingPath('data.tracking_token');
        $this->getJson(
            "/api/v1/restaurants/{$otherOrder->restaurant_id}/orders/{$order->id}/receipt",
            $this->authHeaders($owner),
        )->assertForbidden();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/receipt",
            $this->authHeaders($kitchen),
        )->assertForbidden();
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/receipt",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.total', '10.00')
            ->assertJsonCount(1, 'data.orders');
        $this->assertDatabaseCount('order_receipts', 1);
        $this->assertDatabaseCount('sale_recognitions', 1);

        $order->items()->firstOrFail()->update(['product_name' => 'Renamed Tea']);
        $restaurant->update(['name' => 'Renamed Restaurant']);
        $this->getJson(
            "/api/v1/public/orders/{$order->order_number}/receipt?token={$order->tracking_token}",
        )
            ->assertOk()
            ->assertJsonPath('data.snapshot.restaurant_name', 'Saffron House')
            ->assertJsonPath('data.snapshot.items.0.product_name', 'Tea');

        foreach ([
            ['table' => 'order_receipts', 'id' => $receipt->id, 'column' => 'receipt_number'],
            [
                'table' => 'sale_recognitions',
                'id' => DB::table('sale_recognitions')->value('id'),
                'column' => 'gross_amount',
            ],
        ] as $record) {
            $this->assertDatabaseMutationRejected(
                fn () => DB::table($record['table'])->where('id', $record['id'])->update([
                    $record['column'] => '1.00',
                ]),
                fn () => $this->assertSame(
                    1,
                    DB::table($record['table'])->where('id', $record['id'])->count(),
                ),
                "{$record['table']} must reject updates to immutable records.",
            );
        }

        $this->complete($restaurant, $owner, $order)->assertUnprocessable();
        $this->assertDatabaseCount('order_receipts', 1);
        $this->assertDatabaseCount('sale_recognitions', 1);
    }

    public function test_recorded_refund_changes_payment_status_without_reopening_completed_order(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createServedOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order]);
        $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');
        $this->complete($restaurant, $owner, $order)->assertOk();
        $receiptSnapshot = DB::table('order_receipts')->value('snapshot');

        $refundRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => DB::table('payment_allocations')
                    ->where('order_id', $order->id)
                    ->value('id'),
                'amount' => '2.00',
                'reason' => 'Post-completion refund',
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'phase5-post-completion-refund'],
        )->assertCreated();
        $refundRequestId = $refundRequest->json('data.id');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/record",
            [],
            $this->authHeaders($cashier),
        )->assertOk();

        $this->assertSame(OrderStatus::Completed, $order->fresh()->status);
        $this->assertSame(OrderPaymentStatus::PartiallyRefunded, $order->fresh()->payment_status);
        $this->assertSame('settled', TableBill::query()->findOrFail($billId)->status);
        $this->assertSame($receiptSnapshot, DB::table('order_receipts')->value('snapshot'));
        $this->assertSame(
            '10.00',
            DecimalAmount::formatMinorUnits(
                DecimalAmount::minorUnits((string) DB::table('sale_recognitions')->value('gross_amount')),
            ),
        );
    }

    private function createServedOrder(
        Restaurant $restaurant,
        RestaurantTable $table,
        string $total,
        KitchenTaskStatus $taskStatus = KitchenTaskStatus::Ready,
    ): Order {
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'kitchen_status' => KitchenAcceptanceStatus::Accepted,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'subtotal' => $total,
            'total' => $total,
        ]);
        $item = $order->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'Tea',
            'quantity' => 1,
            'served_quantity' => 1,
            'unit_price' => $total,
            'line_total' => $total,
        ]);
        $station = KitchenStation::query()->firstOrCreate(
            ['restaurant_id' => $restaurant->id, 'name' => 'General Kitchen'],
            ['is_general' => true, 'is_active' => true],
        );
        KitchenTask::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'kitchen_station_id' => $station->id,
            'station_name' => $station->name,
            'status' => $taskStatus,
        ]);

        return $order;
    }

    /**
     * @param  list<Order>  $orders
     */
    private function createBill(
        Restaurant $restaurant,
        RestaurantTable $table,
        User $owner,
        array $orders,
    ): string {
        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => array_map(static fn (Order $order): string => $order->id, $orders)],
            $this->authHeaders($owner),
        )->assertCreated()->json('data.id');
    }

    private function recordPayment(
        Restaurant $restaurant,
        string $billId,
        User $cashier,
        Order $order,
        string $amount,
    ): void {
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => $amount,
                'allocations' => [['order_id' => $order->id, 'amount' => $amount]],
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'phase5-payment-'.$order->id],
        )->assertCreated();
    }

    private function complete(Restaurant $restaurant, User $owner, Order $order): TestResponse
    {
        return $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/status",
            ['status' => OrderStatus::Completed->value],
            $this->authHeaders($owner),
        );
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

    private function assertDatabaseMutationRejected(
        callable $mutation,
        callable $verifyUnchanged,
        string $failureMessage,
    ): void {
        DB::beginTransaction();

        try {
            $mutation();
        } catch (QueryException) {
            DB::rollBack();
            $verifyUnchanged();

            return;
        }

        DB::rollBack();
        $this->fail($failureMessage);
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
