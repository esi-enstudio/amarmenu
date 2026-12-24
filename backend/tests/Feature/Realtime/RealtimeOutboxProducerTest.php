<?php

namespace Tests\Feature\Realtime;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\KitchenTaskStatus;
use App\Enums\MemberRole;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RealtimeEventType;
use App\Enums\RestaurantTableStatus;
use App\Models\Cart;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\User;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Realtime\RealtimeOutboxWriter;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;
use LogicException;
use RuntimeException;
use Tests\TestCase;

class RealtimeOutboxProducerTest extends TestCase
{
    use RefreshDatabase;

    public function test_order_placement_replay_writes_one_minimal_tenant_scoped_event(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create();
        $cart = Cart::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
        ]);
        $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => 1]);
        $url = "/api/v1/public/restaurants/{$restaurant->slug}/orders";
        $headers = ['X-Cart-Token' => $cart->token, 'Idempotency-Key' => 'outbox-order-001'];
        $response = $this->postJson($url, [], $headers)->assertCreated();
        $orderId = $response->json('data.id');

        $this->postJson($url, [], $headers)
            ->assertOk()
            ->assertJsonPath('data.id', $orderId);

        $this->assertSame(1, Order::query()->whereKey($orderId)->count());
        $this->assertSame(1, DB::table('realtime_outbox_events')
            ->where('event_type', 'order.placed')
            ->where('restaurant_id', $restaurant->id)
            ->where('aggregate_id', $orderId)
            ->count());
        $this->assertSame(1, $this->outboxCount('table.status.updated', $table->id));
        $event = DB::table('realtime_outbox_events')
            ->where('event_type', 'order.placed')
            ->where('aggregate_id', $orderId)
            ->first();
        $this->assertSame('[]', $event->payload);
        $this->assertSame($restaurant->id, $event->restaurant_id);
        $this->assertSame(1, $event->schema_version);
        $this->assertSame(0, $event->delivery_attempts);
    }

    public function test_outbox_writer_requires_an_open_domain_transaction(): void
    {
        $restaurant = Restaurant::factory()->create();
        config(['database.connections.outbox_without_transaction' => config('database.connections.sqlite')]);
        DB::purge('outbox_without_transaction');
        $restaurant->setConnection('outbox_without_transaction');

        $this->expectException(LogicException::class);
        app(RealtimeOutboxWriter::class)->record(
            $restaurant,
            RealtimeEventType::OrderPlaced,
            'order.placed:test:outside-transaction',
            'order',
            (string) Str::uuid(),
        );
    }

    public function test_outbox_writer_rejects_unapproved_payload_fields(): void
    {
        $restaurant = Restaurant::factory()->create();

        $this->expectException(InvalidArgumentException::class);
        DB::transaction(fn () => app(RealtimeOutboxWriter::class)->record(
            $restaurant,
            RealtimeEventType::OrderPlaced,
            'order.placed:test:payload-rejection',
            'order',
            (string) Str::uuid(),
            ['note' => 'private customer instruction'],
        ));
    }

    public function test_outbox_writer_accepts_matching_source_retries_and_rejects_mismatches(): void
    {
        $restaurant = Restaurant::factory()->create();
        $writer = app(RealtimeOutboxWriter::class);
        $aggregateId = (string) Str::uuid();
        $events = DB::transaction(function () use ($restaurant, $writer, $aggregateId): array {
            $first = $writer->record(
                $restaurant,
                RealtimeEventType::OrderPlaced,
                'order.placed:test:duplicate-source',
                'order',
                $aggregateId,
            );
            $retry = $writer->record(
                $restaurant,
                RealtimeEventType::OrderPlaced,
                'order.placed:test:duplicate-source',
                'order',
                $aggregateId,
            );

            try {
                $writer->record(
                    $restaurant,
                    RealtimeEventType::OrderPlaced,
                    'order.placed:test:duplicate-source',
                    'order',
                    (string) Str::uuid(),
                );
                $this->fail('A conflicting source reference must be rejected.');
            } catch (DomainException) {
            }

            return [$first, $retry];
        });

        $this->assertSame($events[0]->id, $events[1]->id);
        $this->assertSame(1, DB::table('realtime_outbox_events')
            ->where('source_reference', 'order.placed:test:duplicate-source')
            ->count());
    }

    public function test_outbox_writer_rejects_reused_sources_with_different_types_or_payloads(): void
    {
        $restaurant = Restaurant::factory()->create();
        $aggregateId = (string) Str::uuid();
        $typeConflictSource = 'order.placed:test:type-conflict';
        $payloadConflictSource = 'order.placed:test:payload-conflict';
        $this->insertOutboxEvent(
            $restaurant->id,
            $typeConflictSource,
            'order.placed',
            $aggregateId,
            '[]',
        );
        $this->insertOutboxEvent(
            $restaurant->id,
            $payloadConflictSource,
            'order.placed',
            $aggregateId,
            '{"legacy":"value"}',
        );
        $writer = app(RealtimeOutboxWriter::class);

        foreach ([
            [$typeConflictSource, RealtimeEventType::OrderConfirmed],
            [$payloadConflictSource, RealtimeEventType::OrderPlaced],
        ] as [$sourceReference, $type]) {
            try {
                DB::transaction(fn () => $writer->record(
                    $restaurant,
                    $type,
                    $sourceReference,
                    'order',
                    $aggregateId,
                ));
                $this->fail('A reused source with different event data must be rejected.');
            } catch (DomainException) {
            }
        }

        $this->assertSame(2, DB::table('realtime_outbox_events')->count());
        $stored = DB::table('realtime_outbox_events')
            ->where('source_reference', $payloadConflictSource)
            ->first();
        $this->assertSame(
            ['legacy' => 'value'],
            json_decode($stored->payload, true, flags: JSON_THROW_ON_ERROR),
        );
    }

    public function test_outbox_write_rolls_back_with_the_domain_transaction(): void
    {
        $restaurant = Restaurant::factory()->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $workflow = app(OrderWorkflowService::class);

        try {
            DB::transaction(function () use ($workflow, $order, $actor): void {
                $this->assertInstanceOf(Order::class, $workflow->confirm($order, $actor));
                throw new RuntimeException('rollback the enclosing domain transaction');
            });
            $this->fail('The enclosing transaction should roll back.');
        } catch (RuntimeException $exception) {
            $this->assertSame('rollback the enclosing domain transaction', $exception->getMessage());
        }

        $this->assertSame(OrderStatus::Placed, $order->fresh()->status);
        $this->assertSame(0, $this->outboxCount('order.confirmed', $order->id));
    }

    public function test_workflow_transitions_write_confirmation_kitchen_serving_rejection_and_table_events(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $item = $this->createOrderItem($order, 2);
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
            'status' => KitchenTaskStatus::Pending,
        ]);
        $workflow = app(OrderWorkflowService::class);

        $confirmed = $workflow->confirm($order, $actor);
        $this->assertInstanceOf(Order::class, $confirmed);
        $this->assertInstanceOf(Order::class, $workflow->acceptKitchen($confirmed, $actor));
        $this->assertInstanceOf(
            Order::class,
            $workflow->updateKitchenTask($order, $task->id, KitchenTaskStatus::Preparing, $actor),
        );
        $this->assertInstanceOf(
            Order::class,
            $workflow->updateKitchenTask($order, $task->id, KitchenTaskStatus::Ready, $actor),
        );
        $this->assertInstanceOf(Order::class, $workflow->serveItem($order, $item->id, 1, $actor));

        $this->assertSame(1, $this->outboxCount('order.confirmed', $order->id));
        $this->assertSame(3, $this->outboxCount('kitchen.task.updated', $order->id));
        $this->assertSame(1, $this->outboxCount('order.item.served', $order->id));

        $rejectedOrder = Order::factory()->for($restaurant)->create(['status' => OrderStatus::Placed]);
        $this->assertInstanceOf(Order::class, $workflow->reject($rejectedOrder, $actor, 'Out of stock'));
        $this->assertSame(1, $this->outboxCount('order.rejected', $rejectedOrder->id));
        $rejectionEvent = DB::table('realtime_outbox_events')
            ->where('event_type', 'order.rejected')
            ->where('aggregate_id', $rejectedOrder->id)
            ->first();
        $this->assertSame('[]', $rejectionEvent->payload);

        $table = RestaurantTable::factory()->for($restaurant)->create();
        $this->assertInstanceOf(
            RestaurantTable::class,
            $workflow->updateTableStatus($table, RestaurantTableStatus::Occupied, $actor),
        );
        $this->assertSame(1, $this->outboxCount('table.status.updated', $table->id));
    }

    public function test_order_completion_writes_one_outbox_event(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'fulfillment_type' => FulfillmentType::Takeaway,
            'status' => OrderStatus::Served,
            'kitchen_status' => KitchenAcceptanceStatus::Accepted,
            'payment_status' => OrderPaymentStatus::Paid,
        ]);
        $item = $this->createOrderItem($order, 1);
        $item->forceFill(['served_quantity' => 1])->save();
        $station = KitchenStation::query()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'General Kitchen',
            'is_general' => true,
        ]);
        KitchenTask::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'kitchen_station_id' => $station->id,
            'station_name' => $station->name,
            'status' => KitchenTaskStatus::Ready,
        ]);

        $completed = app(OrderWorkflowService::class)
            ->legacyTransition($order, OrderStatus::Completed, $actor);

        $this->assertInstanceOf(Order::class, $completed);
        $this->assertSame(OrderStatus::Completed, $completed->status);
        $this->assertSame(1, $this->outboxCount('order.completed', $order->id));
    }

    public function test_bill_creation_and_append_write_one_event_each_and_table_status_transitions(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $firstOrder = $this->createDineInOrder($restaurant, $table, '10.00');
        $secondOrder = $this->createDineInOrder($restaurant, $table, '20.00');

        $billId = $this->createBill($restaurant, $table, $owner, [$firstOrder->id]);
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/orders",
            ['order_ids' => [$secondOrder->id]],
            $this->authHeaders($owner),
        )->assertOk();

        $this->assertSame(1, $this->outboxCount('table_bill.created', $billId));
        $this->assertSame(1, $this->outboxCount('table_bill.orders_added', $billId));
        $this->assertSame(2, $this->outboxCount('table.status.updated', $table->id));
    }

    public function test_payment_adjustment_and_refund_transitions_write_once_without_financial_payloads(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);
        $paymentUrl = "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments";
        $paymentHeaders = [...$this->authHeaders($cashier), 'Idempotency-Key' => 'outbox-payment-001'];
        $paymentBody = [
            'method' => 'cash',
            'amount' => '10.00',
            'allocations' => [['order_id' => $order->id, 'amount' => '10.00']],
        ];
        $paymentResponse = $this->postJson($paymentUrl, $paymentBody, $paymentHeaders)->assertCreated();
        $paymentId = $paymentResponse->json('data.id');
        $allocationId = $paymentResponse->json('data.allocations.0.id');
        $this->postJson($paymentUrl, $paymentBody, $paymentHeaders)
            ->assertCreated()
            ->assertJsonPath('data.id', $paymentId);

        $adjustmentUrl = "{$paymentUrl}/{$paymentId}/adjustments";
        $adjustmentHeaders = [...$this->authHeaders($manager), 'Idempotency-Key' => 'outbox-adjustment-001'];
        $adjustmentBody = [
            'payment_allocation_id' => $allocationId,
            'amount' => '1.00',
            'reason' => 'Correction note',
        ];
        $adjustment = $this->postJson($adjustmentUrl, $adjustmentBody, $adjustmentHeaders)->assertCreated();
        $this->postJson($adjustmentUrl, $adjustmentBody, $adjustmentHeaders)
            ->assertCreated()
            ->assertJsonPath('data.id', $adjustment->json('data.id'));

        $refundUrl = "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests";
        $refundHeaders = [...$this->authHeaders($cashier), 'Idempotency-Key' => 'outbox-refund-001'];
        $refundBody = [
            'payment_allocation_id' => $allocationId,
            'amount' => '1.00',
            'reason' => 'Refund detail',
        ];
        $refundRequest = $this->postJson($refundUrl, $refundBody, $refundHeaders)->assertCreated();
        $refundRequestId = $refundRequest->json('data.id');
        $this->postJson($refundUrl, $refundBody, $refundHeaders)
            ->assertCreated()
            ->assertJsonPath('data.id', $refundRequestId);
        $this->postJson(
            "{$refundUrl}/{$refundRequestId}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();
        $this->postJson(
            "{$refundUrl}/{$refundRequestId}/record",
            [],
            $this->authHeaders($cashier),
        )->assertOk();

        $rejectedRequest = $this->postJson(
            $refundUrl,
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '1.00',
                'reason' => 'Second request',
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'outbox-refund-002'],
        )->assertCreated();
        $this->postJson(
            "{$refundUrl}/{$rejectedRequest->json('data.id')}/reject",
            ['reason' => 'Not approved'],
            $this->authHeaders($manager),
        )->assertOk();

        $this->assertSame(1, $this->outboxCount('bill.payment.recorded', $billId));
        $this->assertSame(1, $this->outboxCount('bill.payment.adjusted', $billId));
        $this->assertSame(5, $this->outboxCount('bill.refund.updated', $billId));
        $events = RealtimeOutboxEvent::query()->get();
        $this->assertCount(10, $events);
        $this->assertTrue($events->every(
            static fn (RealtimeOutboxEvent $event): bool => $event->payload === [],
        ));
    }

    private function outboxCount(string $eventType, string $aggregateId): int
    {
        return DB::table('realtime_outbox_events')
            ->where('event_type', $eventType)
            ->where('aggregate_id', $aggregateId)
            ->count();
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

    private function createDineInOrder(Restaurant $restaurant, RestaurantTable $table, string $total): Order
    {
        return Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'currency' => $restaurant->currency,
            'subtotal' => $total,
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => $total,
        ]);
    }

    private function createBill(Restaurant $restaurant, RestaurantTable $table, User $owner, array $orderIds): string
    {
        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => $orderIds],
            $this->authHeaders($owner),
        )->assertCreated()->json('data.id');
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

        return ['Authorization' => 'Bearer '.$user->createToken('realtime-test')->plainTextToken];
    }

    private function insertOutboxEvent(
        string $restaurantId,
        string $sourceReference,
        string $eventType,
        string $aggregateId,
        string $payload,
    ): void {
        DB::table('realtime_outbox_events')->insert([
            'id' => (string) Str::uuid(),
            'restaurant_id' => $restaurantId,
            'event_type' => $eventType,
            'schema_version' => 1,
            'aggregate_type' => 'order',
            'aggregate_id' => $aggregateId,
            'source_reference' => $sourceReference,
            'payload' => $payload,
            'created_at' => now(),
            'available_at' => now(),
            'delivery_attempts' => 0,
        ]);
    }
}
