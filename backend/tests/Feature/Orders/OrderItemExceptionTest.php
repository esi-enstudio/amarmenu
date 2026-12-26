<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\KitchenTaskStatus;
use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemException;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Orders\TableBillService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class OrderItemExceptionTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_remove_an_unstarted_whole_item_line_after_recording_consent(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder($restaurant, subtotal: '30.00', total: '30.00');
        $unavailableItem = $this->createItem($order, 'Unavailable curry', 1, '10.00');
        $remainingItem = $this->createItem($order, 'Rice', 2, '20.00');

        $this->postJson($this->unavailableUrl($restaurant, $order, $unavailableItem), [
            'reason' => 'Customer confirmed the curry is unavailable.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))
            ->assertOk()
            ->assertJsonPath('data.subtotal', '20.00')
            ->assertJsonPath('data.total', '20.00')
            ->assertJsonPath('data.items.0.unavailable', true)
            ->assertJsonPath('data.items.0.line_total', '0.00')
            ->assertJsonPath('data.items.1.unavailable', false)
            ->assertJsonPath('data.exceptions.0.reason', 'Customer confirmed the curry is unavailable.')
            ->assertJsonPath('data.exceptions.0.consent_method', 'phone')
            ->assertJsonPath('data.exceptions.0.actor.id', $owner->id);

        $unavailableItem->refresh();
        $this->assertSame('10.00', $unavailableItem->line_total);
        $this->assertSame('Unavailable curry', $unavailableItem->product_name);
        $this->assertSame(1, $unavailableItem->quantity);
        $this->assertSame(0, $unavailableItem->served_quantity);
        $this->assertSame('20.00', $order->fresh()->subtotal);
        $this->assertSame('20.00', $order->fresh()->total);
        $this->assertSame(1, OrderItemException::query()->where('order_item_id', $unavailableItem->id)->count());
        $this->assertSame(0, OrderItemException::query()->where('order_item_id', $remainingItem->id)->count());
    }

    public function test_unavailable_item_rejects_bill_payment_started_kitchen_or_partially_served_orders(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $table = RestaurantTable::factory()->for($restaurant)->create();

        $billedOrder = $this->createOrder($restaurant, $table, subtotal: '20.00', total: '20.00');
        $billedItem = $this->createItem($billedOrder, 'Billed item', 1, '10.00');
        $bill = TableBill::factory()->forTable($table)->create(['created_by' => $owner->id]);
        TableBillOrder::factory()->forBillAndOrder($bill, $billedOrder)->create([
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
        ]);

        $paidOrder = $this->createOrder(
            $restaurant,
            paymentStatus: OrderPaymentStatus::Paid,
            subtotal: '20.00',
            total: '20.00',
        );
        $paidItem = $this->createItem($paidOrder, 'Paid item', 1, '10.00');

        $preparingOrder = $this->createOrder(
            $restaurant,
            kitchenStatus: KitchenAcceptanceStatus::Accepted,
            status: OrderStatus::Preparing,
            subtotal: '20.00',
            total: '20.00',
        );
        $preparingItem = $this->createItem($preparingOrder, 'Started item', 1, '10.00');
        $this->createTask($preparingOrder, $preparingItem, KitchenTaskStatus::Preparing);

        $partiallyServedOrder = $this->createOrder(
            $restaurant,
            status: OrderStatus::Ready,
            subtotal: '20.00',
            total: '20.00',
        );
        $partiallyServedItem = $this->createItem($partiallyServedOrder, 'Partially served item', 2, '10.00', 1);

        foreach ([
            [$billedOrder, $billedItem],
            [$paidOrder, $paidItem],
            [$preparingOrder, $preparingItem],
            [$partiallyServedOrder, $partiallyServedItem],
        ] as [$order, $item]) {
            $this->postJson($this->unavailableUrl($restaurant, $order, $item), [
                'reason' => 'Customer confirmed this item is unavailable.',
                'consent_method' => 'in_person',
            ], $this->authHeaders($owner))->assertConflict()
                ->assertJsonPath('errors.0.code', 'order_exception_conflict');
            $this->assertSame('20.00', $order->fresh()->subtotal);
            $this->assertSame('20.00', $order->fresh()->total);
            $this->assertSame(0, OrderItemException::query()->where('order_item_id', $item->id)->count());
        }
    }

    public function test_unavailable_item_rejects_cross_tenant_order_or_item_ids(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder($restaurant, subtotal: '20.00', total: '20.00');
        $item = $this->createItem($order, 'Tenant item', 1, '10.00');
        $otherOrder = $this->createOrder($otherRestaurant, subtotal: '20.00', total: '20.00');
        $otherItem = $this->createItem($otherOrder, 'Other tenant item', 1, '10.00');

        $this->postJson($this->unavailableUrl($restaurant, $otherOrder, $otherItem), [
            'reason' => 'Customer confirmed this item is unavailable.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))->assertNotFound();

        $this->postJson($this->unavailableUrl($restaurant, $order, $otherItem), [
            'reason' => 'Customer confirmed this item is unavailable.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))->assertNotFound();

        $this->assertSame('20.00', $order->fresh()->subtotal);
        $this->assertSame('20.00', $otherOrder->fresh()->subtotal);
        $this->assertSame(0, OrderItemException::query()->count());
        $this->assertSame('10.00', $item->fresh()->line_total);
    }

    public function test_unavailable_adjustment_requires_reason_consent_and_order_management_permission(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $kitchen = $this->createMember($restaurant, MemberRole::Kitchen);
        $order = $this->createOrder($restaurant, subtotal: '20.00', total: '20.00');
        $unavailableItem = $this->createItem($order, 'Unavailable item', 1, '10.00');
        $this->createItem($order, 'Remaining item', 1, '10.00');
        $url = $this->unavailableUrl($restaurant, $order, $unavailableItem);

        $this->postJson($url, [
            'consent_method' => 'text_message',
            'reason' => 'Customer confirmed item unavailable.',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'consent_method');

        $this->postJson($url, [
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'reason');

        $this->postJson($url, [
            'consent_method' => 'phone',
            'reason' => 'Customer confirmed item unavailable.',
        ], $this->authHeaders($kitchen))->assertForbidden();

        $this->assertSame('20.00', $order->fresh()->subtotal);
        $this->assertSame(0, OrderItemException::query()->count());
    }

    public function test_last_active_item_cannot_be_removed_as_a_standalone_exception(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder($restaurant, subtotal: '10.00', total: '10.00');
        $item = $this->createItem($order, 'Only item', 1, '10.00');

        $this->postJson($this->unavailableUrl($restaurant, $order, $item), [
            'reason' => 'Customer confirmed this item is unavailable.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))
            ->assertConflict()
            ->assertJsonPath('errors.0.code', 'order_exception_conflict');

        $this->assertSame('10.00', $order->fresh()->subtotal);
        $this->assertSame('10.00', $order->fresh()->total);
        $this->assertSame('10.00', $item->fresh()->line_total);
        $this->assertSame(0, OrderItemException::query()->count());
    }

    public function test_bill_created_after_adjustment_uses_adjusted_total(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder(
            $restaurant,
            $table,
            FulfillmentType::DineIn,
            OrderStatus::Confirmed,
            KitchenAcceptanceStatus::Accepted,
            subtotal: '30.00',
            total: '30.00',
        );
        $unavailableItem = $this->createItem($order, 'Unavailable item', 1, '10.00');
        $this->createItem($order, 'Remaining item', 2, '20.00');

        $this->postJson($this->unavailableUrl($restaurant, $order, $unavailableItem), [
            'reason' => 'Customer confirmed this item is unavailable.',
            'consent_method' => 'in_person',
        ], $this->authHeaders($owner))->assertOk();

        $bill = app(TableBillService::class)->create($restaurant, $table->id, [$order->id], $owner);
        $this->assertSame('20.00', $bill->orders()->firstOrFail()->total);
        $this->assertSame('20.00', $bill->orders()->firstOrFail()->subtotal);
    }

    public function test_cancelled_kitchen_tasks_do_not_block_remaining_order_completion(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder(
            $restaurant,
            status: OrderStatus::Confirmed,
            kitchenStatus: KitchenAcceptanceStatus::Accepted,
            subtotal: '30.00',
            total: '30.00',
        );
        $unavailableItem = $this->createItem($order, 'Unavailable item', 1, '10.00');
        $remainingItem = $this->createItem($order, 'Remaining item', 1, '20.00');
        $cancelledTask = $this->createTask($order, $unavailableItem, KitchenTaskStatus::Pending);
        $remainingTask = $this->createTask($order, $remainingItem, KitchenTaskStatus::Pending);

        $this->postJson($this->unavailableUrl($restaurant, $order, $unavailableItem), [
            'reason' => 'Customer confirmed this item is unavailable.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))->assertOk();

        $order->update(['payment_status' => OrderPaymentStatus::Paid]);
        $workflow = app(OrderWorkflowService::class);
        $this->assertNotFalse($workflow->legacyTransition($order->fresh(), OrderStatus::Preparing, $owner));
        $this->assertNotFalse($workflow->legacyTransition($order->fresh(), OrderStatus::Ready, $owner));
        $this->assertNotFalse($workflow->legacyTransition($order->fresh(), OrderStatus::Served, $owner));
        $completedOrder = $workflow->legacyTransition($order->fresh(), OrderStatus::Completed, $owner);

        $this->assertNotFalse($completedOrder);
        $this->assertSame(KitchenTaskStatus::Cancelled, $cancelledTask->fresh()->status);
        $this->assertSame(KitchenTaskStatus::Ready, $remainingTask->fresh()->status);
        $this->assertSame(0, $unavailableItem->fresh()->served_quantity);
        $this->assertSame(1, $remainingItem->fresh()->served_quantity);
        $this->assertCount(1, $order->receipt()->firstOrFail()->snapshot['items']);
    }

    public function test_per_item_serving_marks_adjusted_order_served_after_remaining_lines_are_served(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder(
            $restaurant,
            status: OrderStatus::Confirmed,
            kitchenStatus: KitchenAcceptanceStatus::Accepted,
            subtotal: '30.00',
            total: '30.00',
        );
        $unavailableItem = $this->createItem($order, 'Unavailable item', 1, '10.00');
        $remainingItem = $this->createItem($order, 'Remaining item', 1, '20.00');
        $this->createTask($order, $unavailableItem, KitchenTaskStatus::Pending);
        $this->createTask($order, $remainingItem, KitchenTaskStatus::Ready);

        $this->postJson($this->unavailableUrl($restaurant, $order, $unavailableItem), [
            'reason' => 'Customer confirmed this item is unavailable.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))->assertOk();

        $workflow = app(OrderWorkflowService::class);
        $this->assertNotFalse($workflow->legacyTransition($order->fresh(), OrderStatus::Preparing, $owner));
        $this->assertNotFalse($workflow->legacyTransition($order->fresh(), OrderStatus::Ready, $owner));

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/items/{$remainingItem->id}/servings",
            ['quantity' => 1],
            $this->authHeaders($owner),
        )->assertOk()
            ->assertJsonPath('data.status', OrderStatus::Served->value);

        $this->assertSame(OrderStatus::Served, $order->fresh()->status);
        $this->assertSame(1, $remainingItem->fresh()->served_quantity);
        $this->assertSame(0, $unavailableItem->fresh()->served_quantity);
    }

    public function test_public_order_resource_hides_staff_exception_details(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createOrder($restaurant, subtotal: '20.00', total: '20.00');
        $item = $this->createItem($order, 'Unavailable item', 1, '10.00');
        $this->createItem($order, 'Remaining item', 1, '10.00');

        $this->postJson($this->unavailableUrl($restaurant, $order, $item), [
            'reason' => 'Private staff note about the customer.',
            'consent_method' => 'phone',
        ], $this->authHeaders($owner))->assertOk();

        $response = $this->getJson(
            "/api/v1/public/orders/{$order->order_number}?token={$order->tracking_token}",
        )
            ->assertOk()
            ->assertJsonPath('data.subtotal', '10.00')
            ->assertJsonPath('data.total', '10.00')
            ->assertJsonPath('data.items.0.unavailable', true)
            ->assertJsonPath('data.items.0.line_total', '0.00')
            ->assertJsonMissingPath('data.exceptions')
            ->assertJsonMissingPath('data.items.0.exception');

        $this->assertStringNotContainsString('Private staff note about the customer.', $response->getContent());
        $this->assertStringNotContainsString($owner->name, $response->getContent());
        $this->assertStringNotContainsString('consent_method', $response->getContent());
    }

    private function createOrder(
        Restaurant $restaurant,
        ?RestaurantTable $table = null,
        FulfillmentType $fulfillmentType = FulfillmentType::Takeaway,
        OrderStatus $status = OrderStatus::Placed,
        KitchenAcceptanceStatus $kitchenStatus = KitchenAcceptanceStatus::Waiting,
        OrderPaymentStatus $paymentStatus = OrderPaymentStatus::Unpaid,
        string $subtotal = '20.00',
        string $total = '20.00',
    ): Order {
        return Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table?->id,
            'fulfillment_type' => $fulfillmentType,
            'status' => $status,
            'kitchen_status' => $kitchenStatus,
            'payment_status' => $paymentStatus,
            'subtotal' => $subtotal,
            'total' => $total,
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
        ]);
    }

    private function createItem(
        Order $order,
        string $name,
        int $quantity,
        string $lineTotal,
        int $servedQuantity = 0,
    ): OrderItem {
        return $order->items()->create([
            'restaurant_id' => $order->restaurant_id,
            'product_name' => $name,
            'quantity' => $quantity,
            'unit_price' => $lineTotal,
            'line_total' => $lineTotal,
            'served_quantity' => $servedQuantity,
        ]);
    }

    private function createTask(
        Order $order,
        OrderItem $item,
        KitchenTaskStatus $status,
    ): KitchenTask {
        $station = KitchenStation::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'name' => $item->product_name.' station',
            'is_general' => false,
            'is_active' => true,
        ]);

        return KitchenTask::query()->create([
            'restaurant_id' => $order->restaurant_id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'kitchen_station_id' => $station->id,
            'station_name' => $station->name,
            'status' => $status,
        ]);
    }

    private function unavailableUrl(Restaurant $restaurant, Order $order, OrderItem $item): string
    {
        return "/api/v1/restaurants/{$restaurant->id}/orders/{$order->id}/items/{$item->id}/unavailable";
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
        Auth::forgetGuards();

        return ['Authorization' => 'Bearer '.$user->createToken('bff')->plainTextToken];
    }
}
