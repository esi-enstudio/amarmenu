<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement(
            'CREATE UNIQUE INDEX menu_products_restaurant_name_lower_unique ON menu_products (restaurant_id, lower(name))',
        );
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS menu_products_restaurant_name_lower_unique');
    }
};
