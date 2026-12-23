<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('menu_products', function (Blueprint $table): void {
            $table->index(
                ['restaurant_id', 'sort_order', 'name', 'id'],
                'menu_products_restaurant_sort_name_id_index',
            );
            $table->index(
                ['restaurant_id', 'menu_category_id', 'sort_order', 'name', 'id'],
                'menu_products_restaurant_category_sort_name_id_index',
            );
        });
    }

    public function down(): void
    {
        Schema::table('menu_products', function (Blueprint $table): void {
            $table->dropIndex('menu_products_restaurant_sort_name_id_index');
            $table->dropIndex('menu_products_restaurant_category_sort_name_id_index');
        });
    }
};
