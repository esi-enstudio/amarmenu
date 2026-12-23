<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TableBillModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_bill_factory_keeps_restaurant_table_and_currency_consistent(): void
    {
        $bill = TableBill::factory()->create();

        $this->assertSame($bill->restaurant_id, $bill->table->restaurant_id);
        $this->assertSame($bill->restaurant_table_id, $bill->table->id);
        $this->assertSame($bill->currency, $bill->restaurant->currency);
        $this->assertSame('open', $bill->status);
    }

    public function test_membership_factory_preserves_exact_order_amounts_and_relationships(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $bill = TableBill::factory()->forTable($table)->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'currency' => $restaurant->currency,
            'subtotal' => '145.25',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '145.25',
        ]);

        $membership = TableBillOrder::factory()->forBillAndOrder($bill, $order)->create();

        $this->assertSame($bill->id, $membership->bill->id);
        $this->assertSame($order->id, $membership->order->id);
        $this->assertSame($restaurant->id, $membership->restaurant_id);
        $this->assertSame($table->id, $membership->restaurant_table_id);
        $this->assertSame('145.25', $membership->subtotal);
        $this->assertSame('145.25', $membership->total);
        $this->assertSame($membership->id, $order->tableBillOrder->id);
    }
}
