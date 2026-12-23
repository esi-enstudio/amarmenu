<?php

namespace Database\Factories;

use App\Enums\FulfillmentType;
use App\Models\Order;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TableBillOrder>
 */
class TableBillOrderFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'table_bill_id' => TableBill::factory(),
            'order_id' => null,
            'restaurant_id' => null,
            'restaurant_table_id' => null,
            'currency' => 'BDT',
            'subtotal' => '0.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '0.00',
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (TableBillOrder $billOrder): void {
            $bill = TableBill::query()->findOrFail($billOrder->table_bill_id);
            $billOrder->restaurant_id = $bill->restaurant_id;
            $billOrder->restaurant_table_id = $bill->restaurant_table_id;
            $billOrder->currency = $bill->currency;

            if ($billOrder->order_id === null) {
                $order = Order::factory()->for($bill->restaurant)->create([
                    'restaurant_table_id' => $bill->restaurant_table_id,
                    'fulfillment_type' => FulfillmentType::DineIn,
                    'currency' => $bill->currency,
                ]);
                $billOrder->order_id = $order->id;
                $billOrder->subtotal = $order->subtotal;
                $billOrder->discount_amount = $order->discount_amount;
                $billOrder->tax_amount = $order->tax_amount;
                $billOrder->service_charge_amount = $order->service_charge_amount;
                $billOrder->total = $order->total;
            }
        });
    }

    public function forBillAndOrder(TableBill $bill, Order $order): static
    {
        return $this->state([
            'table_bill_id' => $bill->id,
            'order_id' => $order->id,
            'restaurant_id' => $bill->restaurant_id,
            'restaurant_table_id' => $bill->restaurant_table_id,
            'currency' => $bill->currency,
            'subtotal' => $order->subtotal,
            'discount_amount' => $order->discount_amount,
            'tax_amount' => $order->tax_amount,
            'service_charge_amount' => $order->service_charge_amount,
            'total' => $order->total,
        ]);
    }
}
