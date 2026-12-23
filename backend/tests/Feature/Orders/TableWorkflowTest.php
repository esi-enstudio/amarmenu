<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\MemberRole;
use App\Enums\OrderStatus;
use App\Models\Cart;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class TableWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_open_bill_blocks_releasing_table_to_available_or_cleaning(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createOwner($restaurant);
        TableBill::factory()->forTable($table)->create(['created_by' => $owner->id]);

        foreach (['available', 'cleaning'] as $status) {
            $this->patchJson(
                "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}/status",
                ['status' => $status],
                $this->authHeaders($owner),
            )
                ->assertUnprocessable()
                ->assertJsonPath('errors.0.code', 'table_has_unsettled_orders');
        }

        $this->assertSame('available', $table->fresh()->status->value);
    }

    public function test_table_with_bill_history_cannot_be_deleted(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createOwner($restaurant);
        TableBill::factory()->forTable($table)->create(['created_by' => $owner->id]);

        $this->deleteJson(
            "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}",
            [],
            $this->authHeaders($owner),
        )
            ->assertConflict()
            ->assertJsonPath('errors.0.code', 'table_has_bills');

        $this->assertDatabaseHas('restaurant_tables', ['id' => $table->id]);
    }

    public function test_multiple_guest_orders_can_share_the_same_table(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create();
        $orderUrl = "/api/v1/public/restaurants/{$restaurant->slug}/orders";
        $orderIds = [];

        foreach (range(1, 2) as $index) {
            $cart = Cart::factory()->for($restaurant)->create([
                'restaurant_table_id' => $table->id,
                'fulfillment_type' => FulfillmentType::DineIn,
            ]);
            $cart->items()->create(['menu_product_id' => $product->id, 'quantity' => $index]);

            $orderIds[] = $this->postJson($orderUrl, [], [
                'X-Cart-Token' => $cart->token,
            ])->assertCreated()->json('data.id');
        }

        $this->assertNotSame($orderIds[0], $orderIds[1]);
        $this->assertSame(2, Order::query()->where('restaurant_table_id', $table->id)->count());
        $this->assertSame('occupied', $table->fresh()->status->value);
    }

    public function test_migration_rollback_respects_foreign_key_order_and_preserves_workflow_state(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'status' => OrderStatus::Served,
        ]);
        $item = $order->items()->create([
            'restaurant_id' => $restaurant->id,
            'product_name' => 'Chicken Curry',
            'quantity' => 2,
            'unit_price' => '100.00',
            'line_total' => '200.00',
        ]);
        $migration = require database_path('migrations/2026_12_23_132843_add_order_workflow_foundation_to_orders_and_tables.php');

        $this->assertTrue(Schema::hasTable('order_item_status_histories'));
        $this->assertTrue(Schema::hasTable('kitchen_tasks'));

        $migration->down();

        $this->assertDatabaseHas('orders', ['id' => $order->id]);
        $this->assertDatabaseHas('order_items', ['id' => $item->id]);
        $this->assertFalse(Schema::hasTable('order_item_status_histories'));
        $this->assertFalse(Schema::hasTable('kitchen_tasks'));

        $migration->up();

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'payment_status' => 'unpaid',
            'kitchen_status' => 'accepted',
        ]);
        $this->assertDatabaseHas('restaurant_tables', [
            'id' => $table->id,
            'status' => 'occupied',
        ]);
        $this->assertDatabaseHas('order_items', [
            'id' => $item->id,
            'served_quantity' => 2,
        ]);
        $this->assertSame(1, DB::table('kitchen_tasks')->where('order_item_id', $item->id)->count());
        $this->assertDatabaseHas('order_status_histories', [
            'order_id' => $order->id,
            'source' => 'legacy_backfill',
            'to_status' => 'served',
        ]);
    }

    private function createOwner(Restaurant $restaurant): User
    {
        $owner = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
        ]);

        return $owner;
    }

    /**
     * @return array{Authorization: string}
     */
    private function authHeaders(User $user): array
    {
        return ['Authorization' => 'Bearer '.$user->createToken('test')->plainTextToken];
    }
}
