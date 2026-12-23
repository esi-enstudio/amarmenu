<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->json('feature_flags')->nullable()->after('features');
        });

        DB::table('subscription_plans')->update([
            'feature_flags' => json_encode([
                'variable_products' => true,
                'product_gallery' => true,
            ]),
        ]);
    }

    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn('feature_flags');
        });
    }
};
