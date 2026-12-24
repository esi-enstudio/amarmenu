<?php

namespace Tests\Feature\Orders;

use App\Models\Order;
use App\Models\OrderReceipt;
use App\Models\Restaurant;
use App\Models\SaleRecognition;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

class OrderReceiptMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_phase5_migration_rolls_back_and_reapplies_without_changing_order_data(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $order = Order::factory()->for($restaurant)->create();
        $migration = $this->phase5Migration();

        $migration->down();

        $this->assertDatabaseHas('orders', ['id' => $order->id]);
        $this->assertFalse(Schema::hasTable('order_receipts'));
        $this->assertFalse(Schema::hasTable('sale_recognitions'));

        $migration->up();

        $this->assertDatabaseHas('orders', ['id' => $order->id]);
        $this->assertTrue(Schema::hasTable('order_receipts'));
        $this->assertTrue(Schema::hasTable('sale_recognitions'));
    }

    public function test_phase5_migration_refuses_to_drop_immutable_receipt_history(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $order = Order::factory()->for($restaurant)->create();
        $receipt = OrderReceipt::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'currency' => $restaurant->currency,
            'receipt_number' => 'RCP-'.$order->order_number,
            'snapshot' => [],
            'issued_at' => now(),
        ]);
        SaleRecognition::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_receipt_id' => $receipt->id,
            'currency' => $restaurant->currency,
            'subtotal' => '10.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'gross_amount' => '10.00',
            'source_reference' => 'order_completed:'.$order->id,
            'recognized_at' => now(),
        ]);

        try {
            $this->phase5Migration()->down();
            $this->fail('The Phase 5 migration must not drop immutable receipt history.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('rollback refused', $exception->getMessage());
        }

        $this->assertDatabaseHas('order_receipts', ['id' => $receipt->id]);
        $this->assertTrue(Schema::hasTable('sale_recognitions'));
    }

    private function phase5Migration(): object
    {
        $migrationPaths = glob(database_path('migrations/*_create_phase5_receipt_and_sale_recognition_tables.php'));

        $this->assertCount(1, $migrationPaths);

        return require $migrationPaths[0];
    }
}
