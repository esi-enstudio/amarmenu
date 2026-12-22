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
        Schema::table('cart_items', function (Blueprint $table): void {
            $table->dropUnique('cart_items_cart_id_menu_product_id_unique');
            $table->foreignUuid('menu_product_variant_id')
                ->nullable()
                ->after('menu_product_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->unique(
                ['cart_id', 'menu_product_id', 'menu_product_variant_id'],
                'cart_items_cart_product_variant_unique',
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('cart_items', function (Blueprint $table): void {
            $table->dropUnique('cart_items_cart_product_variant_unique');
            $table->dropConstrainedForeignId('menu_product_variant_id');
            $table->unique(['cart_id', 'menu_product_id']);
        });
    }
};
