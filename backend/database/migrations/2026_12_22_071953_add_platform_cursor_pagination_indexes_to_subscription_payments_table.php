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
        Schema::table('subscription_payments', function (Blueprint $table): void {
            $table->index(['created_at', 'id'], 'subscription_payments_created_at_id_index');
            $table->index(['status', 'created_at', 'id'], 'subscription_payments_status_created_at_id_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscription_payments', function (Blueprint $table): void {
            $table->dropIndex('subscription_payments_status_created_at_id_index');
            $table->dropIndex('subscription_payments_created_at_id_index');
        });
    }
};
