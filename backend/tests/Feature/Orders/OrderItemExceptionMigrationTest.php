<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class OrderItemExceptionMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_order_item_exception_migration_adds_tenant_scoped_append_only_history(): void
    {
        $this->assertTrue(Schema::hasTable('order_item_exceptions'));

        $foreignKeys = collect(Schema::getForeignKeys('order_item_exceptions'))
            ->map(static fn (array $foreignKey): array => [
                'columns' => $foreignKey['columns'],
                'foreign_table' => $foreignKey['foreign_table'],
                'foreign_columns' => $foreignKey['foreign_columns'],
            ])
            ->all();
        $this->assertContains([
            'columns' => ['order_id', 'restaurant_id'],
            'foreign_table' => 'orders',
            'foreign_columns' => ['id', 'restaurant_id'],
        ], $foreignKeys);
        $this->assertContains([
            'columns' => ['order_item_id', 'restaurant_id', 'order_id'],
            'foreign_table' => 'order_items',
            'foreign_columns' => ['id', 'restaurant_id', 'order_id'],
        ], $foreignKeys);
    }

    public function test_migration_refuses_rollback_when_exception_history_exists(): void
    {
        $restaurant = Restaurant::factory()->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'fulfillment_type' => FulfillmentType::Takeaway,
            'subtotal' => '10.00',
            'total' => '10.00',
        ]);
        $item = $order->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'History item',
            'quantity' => 1,
            'unit_price' => '10.00',
            'line_total' => '10.00',
        ]);
        DB::table('order_item_exceptions')->insert([
            'id' => (string) Str::uuid(),
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'actor_id' => $actor->id,
            'reason' => 'Customer confirmed item unavailable.',
            'consent_method' => 'phone',
            'removed_amount' => '10.00',
            'subtotal_before' => '10.00',
            'subtotal_after' => '0.00',
            'total_before' => '10.00',
            'total_after' => '0.00',
            'created_at' => now(),
        ]);
        $migrationPath = glob(database_path('migrations/*_create_order_item_exceptions_table.php'))[0];
        $migration = require $migrationPath;

        try {
            $migration->down();
            $this->fail('The migration must preserve recorded exception history.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('exception history exists', $exception->getMessage());
        }

        $this->assertTrue(Schema::hasTable('order_item_exceptions'));
        $this->assertSame(1, DB::table('order_item_exceptions')->count());
    }

    public function test_exception_history_rejects_updates(): void
    {
        $itemId = $this->createExceptionHistory();
        try {
            DB::table('order_item_exceptions')
                ->where('order_item_id', $itemId)
                ->update(['reason' => 'Changed history']);
            $this->fail('Recorded exception history must not be updated.');
        } catch (QueryException $exception) {
            $this->assertStringContainsString('append-only', $exception->getMessage());
        }
    }

    public function test_exception_history_rejects_deletes(): void
    {
        $itemId = $this->createExceptionHistory();
        try {
            DB::table('order_item_exceptions')->where('order_item_id', $itemId)->delete();
            $this->fail('Recorded exception history must not be deleted.');
        } catch (QueryException $exception) {
            $this->assertStringContainsString('append-only', $exception->getMessage());
        }
    }

    public function test_empty_exception_migration_can_roll_back_and_reapply(): void
    {
        $migrationPath = glob(database_path('migrations/*_create_order_item_exceptions_table.php'))[0];
        $migration = require $migrationPath;

        $migration->down();
        $this->assertFalse(Schema::hasTable('order_item_exceptions'));
        $migration->up();

        $this->assertTrue(Schema::hasTable('order_item_exceptions'));
        $this->assertTrue(Schema::hasColumn('order_item_exceptions', 'consent_method'));
    }

    private function createExceptionHistory(): string
    {
        $restaurant = Restaurant::factory()->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'fulfillment_type' => FulfillmentType::Takeaway,
            'subtotal' => '10.00',
            'total' => '10.00',
        ]);
        $item = $order->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'History item',
            'quantity' => 1,
            'unit_price' => '10.00',
            'line_total' => '10.00',
        ]);
        DB::table('order_item_exceptions')->insert([
            'id' => (string) Str::uuid(),
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'actor_id' => $actor->id,
            'reason' => 'Customer confirmed item unavailable.',
            'consent_method' => 'phone',
            'removed_amount' => '10.00',
            'subtotal_before' => '10.00',
            'subtotal_after' => '0.00',
            'total_before' => '10.00',
            'total_after' => '0.00',
            'created_at' => now(),
        ]);

        return $item->id;
    }
}
