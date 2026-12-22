<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_payments', function (Blueprint $table): void {
            $table->dropIndex(['restaurant_id', 'created_at']);
            $table->index(['restaurant_id', 'created_at', 'id']);
        });
    }

    public function down(): void
    {
        Schema::table('subscription_payments', function (Blueprint $table): void {
            $table->dropIndex(['restaurant_id', 'created_at', 'id']);
            $table->index(['restaurant_id', 'created_at']);
        });
    }
};
