<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex(['restaurant_id', 'status', 'placed_at']);
            $table->index(['restaurant_id', 'status', 'placed_at', 'id']);
            $table->index(['restaurant_id', 'fulfillment_type', 'placed_at', 'id']);
            $table->index(['restaurant_id', 'placed_at', 'id']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropIndex(['restaurant_id', 'placed_at', 'id']);
            $table->dropIndex(['restaurant_id', 'fulfillment_type', 'placed_at', 'id']);
            $table->dropIndex(['restaurant_id', 'status', 'placed_at', 'id']);
            $table->index(['restaurant_id', 'status', 'placed_at']);
        });
    }
};
