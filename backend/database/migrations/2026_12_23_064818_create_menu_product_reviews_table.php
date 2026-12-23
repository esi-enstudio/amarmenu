<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('menu_product_reviews', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('menu_product_id')
                ->constrained('menu_products')
                ->cascadeOnDelete();
            $table->string('reviewer_name', 120)->nullable();
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->timestamps();

            $table->index(['menu_product_id', 'created_at', 'id'], 'menu_product_reviews_product_created_id_index');
            $table->index(['restaurant_id', 'menu_product_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('menu_product_reviews');
    }
};
