<?php

namespace Tests\Feature\Orders;

use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class TableBillMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_bill_tables_store_decimal_snapshots_and_tenant_table_currency_keys(): void
    {
        $this->assertTrue(Schema::hasColumns('table_bills', [
            'id',
            'restaurant_id',
            'restaurant_table_id',
            'currency',
            'status',
            'created_by',
        ]));
        $this->assertTrue(Schema::hasColumns('table_bill_orders', [
            'table_bill_id',
            'order_id',
            'restaurant_id',
            'restaurant_table_id',
            'currency',
            'subtotal',
            'discount_amount',
            'tax_amount',
            'service_charge_amount',
            'total',
        ]));
        $this->assertContains(Schema::getColumnType('table_bill_orders', 'total'), ['decimal', 'numeric']);
    }

    public function test_membership_composite_foreign_key_rejects_an_order_from_another_table(): void
    {
        $restaurantA = Restaurant::factory()->active()->create();
        $restaurantB = Restaurant::factory()->active()->create();
        $tableA = RestaurantTable::factory()->for($restaurantA)->create();
        $tableB = RestaurantTable::factory()->for($restaurantB)->create();
        $orderB = Order::factory()->for($restaurantB)->create([
            'restaurant_table_id' => $tableB->id,
        ]);
        $billId = $this->createBill($restaurantA, $tableA);

        $this->expectException(QueryException::class);
        DB::table('table_bill_orders')->insert($this->membership(
            $billId,
            $orderB,
            $restaurantA,
            $tableA,
        ));
    }

    public function test_an_order_can_only_be_assigned_to_one_bill(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
        ]);
        $firstBillId = $this->createBill($restaurant, $table);
        $secondBillId = $this->createBill($restaurant, $table);

        DB::table('table_bill_orders')->insert($this->membership(
            $firstBillId,
            $order,
            $restaurant,
            $table,
        ));

        $this->expectException(QueryException::class);
        DB::table('table_bill_orders')->insert($this->membership(
            $secondBillId,
            $order,
            $restaurant,
            $table,
        ));
    }

    public function test_rollback_and_reapplication_preserve_existing_order_and_table_rows(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
        ]);
        $migrationPaths = glob(database_path('migrations/*_create_table_bills_and_table_bill_orders_tables.php'));

        $this->assertCount(1, $migrationPaths);
        $migration = require $migrationPaths[0];
        $migration->down();

        $this->assertDatabaseHas('orders', ['id' => $order->id]);
        $this->assertDatabaseHas('restaurant_tables', ['id' => $table->id]);
        $this->assertFalse(Schema::hasTable('table_bill_orders'));
        $this->assertFalse(Schema::hasTable('table_bills'));

        $migration->up();

        $this->assertDatabaseHas('orders', ['id' => $order->id]);
        $this->assertDatabaseHas('restaurant_tables', ['id' => $table->id]);
        $this->assertTrue(Schema::hasTable('table_bill_orders'));
        $this->assertTrue(Schema::hasTable('table_bills'));
    }

    private function createBill(Restaurant $restaurant, RestaurantTable $table): string
    {
        $id = (string) Str::uuid();
        DB::table('table_bills')->insert([
            'id' => $id,
            'restaurant_id' => $restaurant->id,
            'restaurant_table_id' => $table->id,
            'currency' => $restaurant->currency,
            'status' => 'open',
            'created_by' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $id;
    }

    /**
     * @return array<string, mixed>
     */
    private function membership(
        string $billId,
        Order $order,
        Restaurant $restaurant,
        RestaurantTable $table,
    ): array {
        return [
            'id' => (string) Str::uuid(),
            'table_bill_id' => $billId,
            'order_id' => $order->id,
            'restaurant_id' => $restaurant->id,
            'restaurant_table_id' => $table->id,
            'currency' => $restaurant->currency,
            'subtotal' => '1.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '1.00',
            'created_at' => now(),
            'updated_at' => now(),
        ];
    }
}
