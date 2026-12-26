<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table): void {
            $table->unique(
                ['id', 'restaurant_id', 'order_id'],
                'order_items_exception_tenant_reference_unique',
            );
        });

        Schema::create('order_item_exceptions', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('restaurant_id');
            $table->uuid('order_id');
            $table->uuid('order_item_id');
            $table->foreignUuid('actor_id')->constrained('users')->restrictOnDelete();
            $table->text('reason');
            $table->string('consent_method', 20);
            $table->decimal('removed_amount', 12, 2);
            $table->decimal('subtotal_before', 12, 2);
            $table->decimal('subtotal_after', 12, 2);
            $table->decimal('total_before', 12, 2);
            $table->decimal('total_after', 12, 2);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign(['order_id', 'restaurant_id'], 'order_item_exceptions_order_tenant_fk')
                ->references(['id', 'restaurant_id'])
                ->on('orders')
                ->restrictOnDelete();
            $table->foreign(
                ['order_item_id', 'restaurant_id', 'order_id'],
                'order_item_exceptions_item_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'order_id'])
                ->on('order_items')
                ->restrictOnDelete();
            $table->unique(
                ['order_item_id', 'restaurant_id', 'order_id'],
                'order_item_exceptions_item_unique',
            );
            $table->index(
                ['restaurant_id', 'order_id', 'created_at', 'id'],
                'order_item_exceptions_tenant_order_created_index',
            );
        });

        $this->installImmutableTriggers();
    }

    public function down(): void
    {
        if (Schema::hasTable('order_item_exceptions') && DB::table('order_item_exceptions')->exists()) {
            throw new RuntimeException(
                'Order item exception migration rollback refused because exception history exists.',
            );
        }

        $this->removeImmutableTriggers();
        Schema::dropIfExists('order_item_exceptions');

        Schema::table('order_items', function (Blueprint $table): void {
            $table->dropUnique('order_items_exception_tenant_reference_unique');
        });
    }

    private function installImmutableTriggers(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'pgsql') {
            DB::unprepared(
                "CREATE OR REPLACE FUNCTION prevent_order_item_exception_mutation() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Order item exception records are append-only.'; END; $$ LANGUAGE plpgsql",
            );
            DB::unprepared(
                'CREATE TRIGGER prevent_order_item_exceptions_mutation BEFORE UPDATE OR DELETE ON order_item_exceptions FOR EACH ROW EXECUTE FUNCTION prevent_order_item_exception_mutation()',
            );

            return;
        }

        if ($driver === 'sqlite') {
            DB::unprepared(
                "CREATE TRIGGER prevent_order_item_exceptions_update BEFORE UPDATE ON order_item_exceptions BEGIN SELECT RAISE(ABORT, 'Order item exception records are append-only.'); END",
            );
            DB::unprepared(
                "CREATE TRIGGER prevent_order_item_exceptions_delete BEFORE DELETE ON order_item_exceptions BEGIN SELECT RAISE(ABORT, 'Order item exception records are append-only.'); END",
            );

            return;
        }

        throw new RuntimeException("Order item exception immutability does not support the {$driver} driver.");
    }

    private function removeImmutableTriggers(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'pgsql') {
            DB::unprepared('DROP TRIGGER IF EXISTS prevent_order_item_exceptions_mutation ON order_item_exceptions');
            DB::unprepared('DROP FUNCTION IF EXISTS prevent_order_item_exception_mutation()');

            return;
        }

        if ($driver === 'sqlite') {
            DB::unprepared('DROP TRIGGER IF EXISTS prevent_order_item_exceptions_update');
            DB::unprepared('DROP TRIGGER IF EXISTS prevent_order_item_exceptions_delete');

            return;
        }

        throw new RuntimeException("Order item exception immutability does not support the {$driver} driver.");
    }
};
