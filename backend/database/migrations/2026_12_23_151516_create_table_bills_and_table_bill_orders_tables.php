<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('restaurant_tables', function (Blueprint $table): void {
            $table->unique(['id', 'restaurant_id'], 'restaurant_tables_bill_tenant_table_unique');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->unique(
                ['id', 'restaurant_id', 'restaurant_table_id', 'currency'],
                'orders_bill_tenant_table_currency_unique',
            );
        });

        Schema::create('table_bills', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('restaurant_table_id');
            $table->char('currency', 3);
            $table->string('status')->default('open');
            $table->foreignUuid('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(
                ['id', 'restaurant_id', 'restaurant_table_id', 'currency'],
                'table_bills_tenant_table_currency_unique',
            );
            $table->foreign(['restaurant_table_id', 'restaurant_id'], 'table_bills_table_tenant_fk')
                ->references(['id', 'restaurant_id'])
                ->on('restaurant_tables')
                ->cascadeOnDelete();
            $table->index(['restaurant_id', 'status', 'created_at', 'id'], 'table_bills_tenant_status_created_index');
            $table->index(
                ['restaurant_id', 'restaurant_table_id', 'status', 'created_at', 'id'],
                'table_bills_tenant_table_status_created_index',
            );
        });

        Schema::create('table_bill_orders', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('table_bill_id');
            $table->uuid('order_id');
            $table->uuid('restaurant_id');
            $table->uuid('restaurant_table_id');
            $table->char('currency', 3);
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount_amount', 12, 2);
            $table->decimal('tax_amount', 12, 2);
            $table->decimal('service_charge_amount', 12, 2);
            $table->decimal('total', 12, 2);
            $table->timestamps();

            $table->unique('order_id', 'table_bill_orders_order_unique');
            $table->foreign(
                ['table_bill_id', 'restaurant_id', 'restaurant_table_id', 'currency'],
                'table_bill_orders_bill_tenant_table_currency_fk',
            )
                ->references(['id', 'restaurant_id', 'restaurant_table_id', 'currency'])
                ->on('table_bills')
                ->cascadeOnDelete();
            $table->foreign(
                ['order_id', 'restaurant_id', 'restaurant_table_id', 'currency'],
                'table_bill_orders_order_tenant_table_currency_fk',
            )
                ->references(['id', 'restaurant_id', 'restaurant_table_id', 'currency'])
                ->on('orders')
                ->cascadeOnDelete();
            $table->index(
                ['restaurant_id', 'table_bill_id', 'created_at', 'id'],
                'table_bill_orders_tenant_bill_created_index',
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('table_bill_orders');
        Schema::dropIfExists('table_bills');

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropUnique('orders_bill_tenant_table_currency_unique');
        });

        Schema::table('restaurant_tables', function (Blueprint $table): void {
            $table->dropUnique('restaurant_tables_bill_tenant_table_unique');
        });
    }
};
