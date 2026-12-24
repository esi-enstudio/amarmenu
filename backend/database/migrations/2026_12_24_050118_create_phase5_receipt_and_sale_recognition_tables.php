<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->unique(['id', 'restaurant_id'], 'orders_phase5_receipt_tenant_unique');
        });

        Schema::create('order_receipts', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('restaurant_id');
            $table->uuid('order_id');
            $table->uuid('table_bill_order_id')->nullable();
            $table->uuid('table_bill_id')->nullable();
            $table->uuid('restaurant_table_id')->nullable();
            $table->char('currency', 3);
            $table->string('receipt_number', 100)->unique('order_receipts_number_unique');
            $table->json('snapshot');
            $table->timestamp('issued_at');
            $table->timestamp('created_at')->useCurrent();

            $table->unique('order_id', 'order_receipts_order_unique');
            $table->unique(
                ['id', 'restaurant_id', 'order_id'],
                'order_receipts_tenant_order_unique',
            );
            $table->foreign('restaurant_id', 'order_receipts_restaurant_fk')
                ->references('id')->on('restaurants')->restrictOnDelete();
            $table->foreign(['order_id', 'restaurant_id'], 'order_receipts_order_tenant_fk')
                ->references(['id', 'restaurant_id'])->on('orders')->restrictOnDelete();
            $table->foreign(
                ['table_bill_order_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'order_receipts_bill_order_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('table_bill_orders')
                ->restrictOnDelete();
            $table->index(
                ['restaurant_id', 'issued_at', 'id'],
                'order_receipts_tenant_issued_index',
            );
        });

        Schema::create('sale_recognitions', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('restaurant_id');
            $table->uuid('order_id');
            $table->uuid('order_receipt_id');
            $table->uuid('table_bill_order_id')->nullable();
            $table->uuid('table_bill_id')->nullable();
            $table->uuid('restaurant_table_id')->nullable();
            $table->char('currency', 3);
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount_amount', 12, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('service_charge_amount', 12, 2);
            $table->decimal('gross_amount', 12, 2);
            $table->string('source_reference', 160)->unique('sale_recognitions_source_unique');
            $table->timestamp('recognized_at');

            $table->unique('order_id', 'sale_recognitions_order_unique');
            $table->foreign('restaurant_id', 'sale_recognitions_restaurant_fk')
                ->references('id')->on('restaurants')->restrictOnDelete();
            $table->foreign(['order_id', 'restaurant_id'], 'sale_recognitions_order_tenant_fk')
                ->references(['id', 'restaurant_id'])->on('orders')->restrictOnDelete();
            $table->foreign(
                ['order_receipt_id', 'restaurant_id', 'order_id'],
                'sale_recognitions_receipt_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'order_id'])
                ->on('order_receipts')
                ->restrictOnDelete();
            $table->foreign(
                ['table_bill_order_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'sale_recognitions_bill_order_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('table_bill_orders')
                ->restrictOnDelete();
            $table->index(
                ['restaurant_id', 'recognized_at', 'id'],
                'sale_recognitions_tenant_recognized_index',
            );
        });

        $this->installImmutableTriggers();
    }

    public function down(): void
    {
        foreach (['sale_recognitions', 'order_receipts'] as $table) {
            if (Schema::hasTable($table) && DB::table($table)->exists()) {
                throw new RuntimeException(
                    'Phase 5 receipt and sale-recognition rollback refused because immutable records exist.',
                );
            }
        }

        $this->removeImmutableTriggers();
        Schema::dropIfExists('sale_recognitions');
        Schema::dropIfExists('order_receipts');

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropUnique('orders_phase5_receipt_tenant_unique');
        });
    }

    private function installImmutableTriggers(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'pgsql') {
            DB::unprepared(
                "CREATE OR REPLACE FUNCTION prevent_phase5_receipt_mutation() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Receipt and sale-recognition records are immutable.'; END; $$ LANGUAGE plpgsql",
            );
        }

        foreach (['order_receipts', 'sale_recognitions'] as $table) {
            if ($driver === 'pgsql') {
                DB::unprepared(
                    "CREATE TRIGGER prevent_{$table}_mutation BEFORE UPDATE OR DELETE ON {$table} FOR EACH ROW EXECUTE FUNCTION prevent_phase5_receipt_mutation()",
                );
            } elseif ($driver === 'sqlite') {
                DB::unprepared(
                    "CREATE TRIGGER prevent_{$table}_update BEFORE UPDATE ON {$table} BEGIN SELECT RAISE(ABORT, 'Receipt and sale-recognition records are immutable.'); END",
                );
                DB::unprepared(
                    "CREATE TRIGGER prevent_{$table}_delete BEFORE DELETE ON {$table} BEGIN SELECT RAISE(ABORT, 'Receipt and sale-recognition records are immutable.'); END",
                );
            } else {
                throw new RuntimeException("Phase 5 immutability triggers do not support the {$driver} driver.");
            }
        }
    }

    private function removeImmutableTriggers(): void
    {
        $driver = DB::connection()->getDriverName();
        foreach (['order_receipts', 'sale_recognitions'] as $table) {
            if ($driver === 'pgsql') {
                DB::unprepared("DROP TRIGGER IF EXISTS prevent_{$table}_mutation ON {$table}");
            } elseif ($driver === 'sqlite') {
                DB::unprepared("DROP TRIGGER IF EXISTS prevent_{$table}_update");
                DB::unprepared("DROP TRIGGER IF EXISTS prevent_{$table}_delete");
            }
        }

        if ($driver === 'pgsql') {
            DB::unprepared('DROP FUNCTION IF EXISTS prevent_phase5_receipt_mutation()');
        }
    }
};
