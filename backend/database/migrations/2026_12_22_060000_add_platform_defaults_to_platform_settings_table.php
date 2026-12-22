<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            $table->boolean('require_manual_approval')->default(true);
            $table->uuid('default_subscription_plan_id')->nullable()->index();
            $table->char('default_currency', 3)->default('BDT');
            $table->string('default_timezone')->default('Asia/Dhaka');
            $table->string('support_email')->nullable()->default('support@amarmenu.app');
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            $table->dropColumn([
                'require_manual_approval',
                'default_subscription_plan_id',
                'default_currency',
                'default_timezone',
                'support_email',
            ]);
        });
    }
};
