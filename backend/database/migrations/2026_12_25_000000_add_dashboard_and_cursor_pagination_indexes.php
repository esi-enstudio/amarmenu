<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('restaurant_members', function (Blueprint $table): void {
            $table->index(
                ['restaurant_id', 'created_at', 'id'],
                'restaurant_members_restaurant_created_id_index',
            );
        });

        Schema::table('menu_categories', function (Blueprint $table): void {
            $table->index(
                ['restaurant_id', 'sort_order', 'name', 'id'],
                'menu_categories_restaurant_sort_name_id_index',
            );
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->index(['name', 'email', 'id'], 'users_name_email_id_index');
        });

        Schema::table('audit_logs', function (Blueprint $table): void {
            $table->index(['created_at', 'id'], 'audit_logs_created_id_index');
            $table->index(
                ['restaurant_id', 'created_at', 'id'],
                'audit_logs_restaurant_created_id_index',
            );
        });

        Schema::table('restaurants', function (Blueprint $table): void {
            $table->index(['created_at', 'id'], 'restaurants_created_id_index');
            $table->index(
                ['status', 'created_at', 'id'],
                'restaurants_status_created_id_index',
            );
        });
    }

    public function down(): void
    {
        Schema::table('restaurant_members', function (Blueprint $table): void {
            $table->dropIndex('restaurant_members_restaurant_created_id_index');
        });

        Schema::table('menu_categories', function (Blueprint $table): void {
            $table->dropIndex('menu_categories_restaurant_sort_name_id_index');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropIndex('users_name_email_id_index');
        });

        Schema::table('audit_logs', function (Blueprint $table): void {
            $table->dropIndex('audit_logs_created_id_index');
            $table->dropIndex('audit_logs_restaurant_created_id_index');
        });

        Schema::table('restaurants', function (Blueprint $table): void {
            $table->dropIndex('restaurants_created_id_index');
            $table->dropIndex('restaurants_status_created_id_index');
        });
    }
};
