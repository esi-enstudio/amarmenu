<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('menu_product_reviews', function (Blueprint $table): void {
            $table->decimal('rating', 2, 1)->change();
        });
    }

    public function down(): void
    {
        Schema::table('menu_product_reviews', function (Blueprint $table): void {
            $table->unsignedTinyInteger('rating')->change();
        });
    }
};
