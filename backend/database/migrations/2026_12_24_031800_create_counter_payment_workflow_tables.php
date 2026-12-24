<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('table_bill_orders', function (Blueprint $table): void {
            $table->unique(
                ['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'table_bill_orders_payment_allocation_reference_unique',
            );
        });

        Schema::create('counter_payments', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('restaurant_id');
            $table->uuid('table_bill_id');
            $table->uuid('restaurant_table_id');
            $table->char('currency', 3);
            $table->string('method', 20);
            $table->decimal('amount', 12, 2);
            $table->string('idempotency_key', 128);
            $table->char('request_hash', 64);
            $table->foreignUuid('recorded_by')->constrained('users')->restrictOnDelete();
            $table->string('recorded_by_name');
            $table->string('reference', 120)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('restaurant_id', 'counter_payments_restaurant_fk')
                ->references('id')->on('restaurants')->restrictOnDelete();
            $table->foreign(
                ['table_bill_id', 'restaurant_id', 'restaurant_table_id', 'currency'],
                'counter_payments_bill_tenant_table_currency_fk',
            )
                ->references(['id', 'restaurant_id', 'restaurant_table_id', 'currency'])
                ->on('table_bills')
                ->restrictOnDelete();
            $table->unique(
                ['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'currency'],
                'counter_payments_tenant_bill_table_currency_unique',
            );
            $table->unique(
                ['restaurant_id', 'table_bill_id', 'idempotency_key'],
                'counter_payments_bill_idempotency_unique',
            );
            $table->index(
                ['restaurant_id', 'table_bill_id', 'created_at', 'id'],
                'counter_payments_tenant_bill_created_index',
            );
        });

        Schema::create('payment_allocations', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('counter_payment_id');
            $table->uuid('table_bill_order_id');
            $table->uuid('order_id');
            $table->uuid('restaurant_id');
            $table->uuid('table_bill_id');
            $table->uuid('restaurant_table_id');
            $table->char('currency', 3);
            $table->decimal('amount', 12, 2);
            $table->timestamp('created_at')->useCurrent();

            $table->foreign(
                ['counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'currency'],
                'payment_allocations_payment_tenant_bill_table_currency_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'currency'])
                ->on('counter_payments')
                ->restrictOnDelete();
            $table->foreign(
                ['table_bill_order_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_allocations_bill_order_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('table_bill_orders')
                ->restrictOnDelete();
            $table->unique(
                ['counter_payment_id', 'table_bill_order_id'],
                'payment_allocations_payment_bill_order_unique',
            );
            $table->unique(
                ['id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_allocations_financial_source_unique',
            );
            $table->unique(
                ['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_allocations_ledger_reference_unique',
            );
            $table->index(
                ['restaurant_id', 'table_bill_id', 'created_at', 'id'],
                'payment_allocations_tenant_bill_created_index',
            );
            $table->index(
                ['restaurant_id', 'order_id', 'created_at', 'id'],
                'payment_allocations_tenant_order_created_index',
            );
        });

        Schema::create('refund_requests', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('payment_allocation_id');
            $table->uuid('counter_payment_id');
            $table->uuid('restaurant_id');
            $table->uuid('table_bill_id');
            $table->uuid('restaurant_table_id');
            $table->uuid('order_id');
            $table->char('currency', 3);
            $table->decimal('amount', 12, 2);
            $table->string('idempotency_key', 128);
            $table->char('request_hash', 64);
            $table->text('reason');
            $table->string('status', 20)->default('pending');
            $table->foreignUuid('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('requested_by_name');
            $table->foreignUuid('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('reviewed_by_name')->nullable();
            $table->text('decision_reason')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->foreign(
                ['payment_allocation_id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'refund_requests_allocation_tenant_fk',
            )
                ->references(['id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('payment_allocations')
                ->restrictOnDelete();
            $table->unique(
                ['id', 'payment_allocation_id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'refund_requests_financial_source_unique',
            );
            $table->unique(
                ['restaurant_id', 'table_bill_id', 'idempotency_key'],
                'refund_requests_bill_idempotency_unique',
            );
            $table->index(
                ['restaurant_id', 'restaurant_table_id', 'status', 'order_id'],
                'refund_requests_tenant_table_status_order_index',
            );
            $table->index(
                ['restaurant_id', 'status', 'created_at', 'id'],
                'refund_requests_tenant_status_created_index',
            );
        });

        Schema::create('payment_refunds', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('refund_request_id')->unique('payment_refunds_request_unique');
            $table->uuid('payment_allocation_id');
            $table->uuid('counter_payment_id');
            $table->uuid('restaurant_id');
            $table->uuid('table_bill_id');
            $table->uuid('restaurant_table_id');
            $table->uuid('order_id');
            $table->char('currency', 3);
            $table->decimal('amount', 12, 2);
            $table->foreignUuid('approved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('approved_by_name');
            $table->foreignUuid('recorded_by')->constrained('users')->restrictOnDelete();
            $table->string('recorded_by_name');
            $table->text('reason');
            $table->timestamp('created_at')->useCurrent();

            $table->foreign(
                ['refund_request_id', 'payment_allocation_id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_refunds_request_tenant_fk',
            )
                ->references(['id', 'payment_allocation_id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('refund_requests')
                ->restrictOnDelete();
            $table->foreign(
                ['payment_allocation_id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_refunds_allocation_tenant_fk',
            )
                ->references(['id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('payment_allocations')
                ->restrictOnDelete();
            $table->unique(
                ['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_refunds_financial_source_unique',
            );
            $table->index(
                ['restaurant_id', 'table_bill_id', 'created_at', 'id'],
                'payment_refunds_tenant_bill_created_index',
            );
        });

        Schema::create('payment_adjustments', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('payment_allocation_id');
            $table->uuid('counter_payment_id');
            $table->uuid('restaurant_id');
            $table->uuid('table_bill_id');
            $table->uuid('restaurant_table_id');
            $table->uuid('order_id');
            $table->char('currency', 3);
            $table->string('adjustment_type', 20)->default('reversal');
            $table->decimal('amount', 12, 2);
            $table->string('idempotency_key', 128);
            $table->char('request_hash', 64);
            $table->foreignUuid('recorded_by')->constrained('users')->restrictOnDelete();
            $table->string('recorded_by_name');
            $table->text('reason');
            $table->timestamp('created_at')->useCurrent();

            $table->foreign(
                ['payment_allocation_id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_adjustments_allocation_tenant_fk',
            )
                ->references(['id', 'counter_payment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('payment_allocations')
                ->restrictOnDelete();
            $table->unique(
                ['restaurant_id', 'table_bill_id', 'idempotency_key'],
                'payment_adjustments_bill_idempotency_unique',
            );
            $table->unique(
                ['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'payment_adjustments_financial_source_unique',
            );
            $table->index(
                ['restaurant_id', 'table_bill_id', 'created_at', 'id'],
                'payment_adjustments_tenant_bill_created_index',
            );
        });

        Schema::create('financial_ledger_entries', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('restaurant_id');
            $table->uuid('table_bill_id');
            $table->uuid('restaurant_table_id');
            $table->uuid('order_id');
            $table->char('currency', 3);
            $table->string('purpose', 32);
            $table->string('direction', 8);
            $table->decimal('amount', 12, 2);
            $table->string('source_type', 32);
            $table->uuid('source_id');
            $table->string('source_reference', 100)->unique('financial_ledger_source_reference_unique');
            $table->uuid('payment_allocation_id')->nullable();
            $table->uuid('payment_refund_id')->nullable();
            $table->uuid('payment_adjustment_id')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('restaurant_id', 'financial_ledger_restaurant_fk')
                ->references('id')->on('restaurants')->restrictOnDelete();
            $table->foreign(
                ['payment_allocation_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'financial_ledger_allocation_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('payment_allocations')
                ->restrictOnDelete();
            $table->foreign(
                ['payment_refund_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'financial_ledger_refund_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('payment_refunds')
                ->restrictOnDelete();
            $table->foreign(
                ['payment_adjustment_id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'],
                'financial_ledger_adjustment_tenant_fk',
            )
                ->references(['id', 'restaurant_id', 'table_bill_id', 'restaurant_table_id', 'order_id', 'currency'])
                ->on('payment_adjustments')
                ->restrictOnDelete();
            $table->unique(
                ['source_type', 'source_id'],
                'financial_ledger_source_type_id_unique',
            );
            $table->index(
                ['restaurant_id', 'purpose', 'created_at', 'id'],
                'financial_ledger_tenant_purpose_created_index',
            );
        });

        $this->installLedgerChecks();
        $this->installImmutableTriggers();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $financialTables = [
            'financial_ledger_entries',
            'payment_adjustments',
            'payment_refunds',
            'refund_requests',
            'payment_allocations',
            'counter_payments',
        ];

        foreach ($financialTables as $financialTable) {
            if (Schema::hasTable($financialTable) && DB::table($financialTable)->exists()) {
                throw new RuntimeException(
                    'Counter payment migration rollback refused because immutable financial history exists.',
                );
            }
        }

        $this->removeImmutableTriggers();

        foreach ($financialTables as $financialTable) {
            Schema::dropIfExists($financialTable);
        }

        Schema::table('table_bill_orders', function (Blueprint $table): void {
            $table->dropUnique('table_bill_orders_payment_allocation_reference_unique');
        });
    }

    /**
     * @return list<string>
     */
    private function immutableTables(): array
    {
        return [
            'counter_payments',
            'payment_allocations',
            'payment_refunds',
            'payment_adjustments',
            'financial_ledger_entries',
        ];
    }

    private function installImmutableTriggers(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'pgsql') {
            DB::unprepared(
                "CREATE OR REPLACE FUNCTION prevent_counter_financial_mutation() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Financial records are append-only.'; END; $$ LANGUAGE plpgsql",
            );
        }

        foreach ($this->immutableTables() as $table) {
            if ($driver === 'pgsql') {
                DB::unprepared(
                    "CREATE TRIGGER prevent_{$table}_mutation BEFORE UPDATE OR DELETE ON {$table} FOR EACH ROW EXECUTE FUNCTION prevent_counter_financial_mutation()",
                );
            } elseif ($driver === 'sqlite') {
                DB::unprepared(
                    "CREATE TRIGGER prevent_{$table}_update BEFORE UPDATE ON {$table} BEGIN SELECT RAISE(ABORT, 'Financial records are append-only.'); END",
                );
                DB::unprepared(
                    "CREATE TRIGGER prevent_{$table}_delete BEFORE DELETE ON {$table} BEGIN SELECT RAISE(ABORT, 'Financial records are append-only.'); END",
                );
            } else {
                throw new RuntimeException("Counter payment immutability triggers do not support the {$driver} driver.");
            }
        }
    }

    private function removeImmutableTriggers(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'sqlite') {
            DB::unprepared('DROP TRIGGER IF EXISTS financial_ledger_entries_validate_insert');
        }

        foreach ($this->immutableTables() as $table) {
            if ($driver === 'pgsql') {
                DB::unprepared("DROP TRIGGER IF EXISTS prevent_{$table}_mutation ON {$table}");
            } elseif ($driver === 'sqlite') {
                DB::unprepared("DROP TRIGGER IF EXISTS prevent_{$table}_update");
                DB::unprepared("DROP TRIGGER IF EXISTS prevent_{$table}_delete");
            }
        }

        if ($driver === 'pgsql') {
            DB::unprepared('DROP FUNCTION IF EXISTS prevent_counter_financial_mutation()');
        }
    }

    private function installLedgerChecks(): void
    {
        $driver = DB::connection()->getDriverName();
        if ($driver === 'pgsql') {
            DB::unprepared(
                "ALTER TABLE financial_ledger_entries ADD CONSTRAINT financial_ledger_entry_valid_check CHECK (amount > 0 AND ((CASE WHEN payment_allocation_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN payment_refund_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN payment_adjustment_id IS NOT NULL THEN 1 ELSE 0 END) = 1) AND ((source_type = 'payment_allocation' AND payment_allocation_id IS NOT NULL AND source_id = payment_allocation_id AND purpose = 'counter_collection' AND direction = 'credit') OR (source_type = 'payment_refund' AND payment_refund_id IS NOT NULL AND source_id = payment_refund_id AND purpose = 'counter_refund' AND direction = 'debit') OR (source_type = 'payment_adjustment' AND payment_adjustment_id IS NOT NULL AND source_id = payment_adjustment_id AND purpose = 'payment_reversal' AND direction = 'debit')))",
            );

            return;
        }

        if ($driver === 'sqlite') {
            DB::unprepared(
                "CREATE TRIGGER financial_ledger_entries_validate_insert BEFORE INSERT ON financial_ledger_entries WHEN NEW.amount <= 0 OR ((CASE WHEN NEW.payment_allocation_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN NEW.payment_refund_id IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN NEW.payment_adjustment_id IS NOT NULL THEN 1 ELSE 0 END) != 1) OR NOT ((NEW.source_type = 'payment_allocation' AND NEW.payment_allocation_id IS NOT NULL AND NEW.source_id = NEW.payment_allocation_id AND NEW.purpose = 'counter_collection' AND NEW.direction = 'credit') OR (NEW.source_type = 'payment_refund' AND NEW.payment_refund_id IS NOT NULL AND NEW.source_id = NEW.payment_refund_id AND NEW.purpose = 'counter_refund' AND NEW.direction = 'debit') OR (NEW.source_type = 'payment_adjustment' AND NEW.payment_adjustment_id IS NOT NULL AND NEW.source_id = NEW.payment_adjustment_id AND NEW.purpose = 'payment_reversal' AND NEW.direction = 'debit')) BEGIN SELECT RAISE(ABORT, 'Financial ledger entry purpose or source is invalid.'); END",
            );

            return;
        }

        throw new RuntimeException("Financial ledger constraints do not support the {$driver} driver.");
    }
};
