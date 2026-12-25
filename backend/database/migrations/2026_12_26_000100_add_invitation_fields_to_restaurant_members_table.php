<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('restaurant_members', function (Blueprint $table): void {
            $table->timestamp('invited_at')->nullable()->after('status');
            $table->string('invitation_token_hash', 64)->nullable()->after('invited_at');
            $table->timestamp('invitation_expires_at')->nullable()->after('invitation_token_hash');
            $table->boolean('password_setup_required')->default(false)->after('invitation_expires_at');
            $table->index(
                ['restaurant_id', 'status', 'invited_at'],
                'restaurant_members_restaurant_status_invited_index',
            );
        });
    }

    public function down(): void
    {
        Schema::table('restaurant_members', function (Blueprint $table): void {
            $table->dropIndex('restaurant_members_restaurant_status_invited_index');
            $table->dropColumn([
                'invited_at',
                'invitation_token_hash',
                'invitation_expires_at',
                'password_setup_required',
            ]);
        });
    }
};
