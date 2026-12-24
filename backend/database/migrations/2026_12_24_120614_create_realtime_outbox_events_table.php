<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('realtime_outbox_events', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('restaurant_id');
            $table->string('event_type', 80);
            $table->unsignedSmallInteger('schema_version')->default(1);
            $table->string('aggregate_type', 64);
            $table->string('aggregate_id', 64);
            $table->string('source_reference', 191)->unique('realtime_outbox_source_unique');
            $table->json('payload');
            $table->timestamp('created_at');
            $table->timestamp('available_at');
            $table->unsignedInteger('delivery_attempts')->default(0);
            $table->uuid('lease_token')->nullable();
            $table->timestamp('lease_expires_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->string('last_error', 1024)->nullable();

            $table->foreign('restaurant_id', 'realtime_outbox_restaurant_fk')
                ->references('id')
                ->on('restaurants')
                ->restrictOnDelete();
            $table->index(
                ['published_at', 'failed_at', 'available_at', 'lease_expires_at'],
                'realtime_outbox_due_index',
            );
            $table->index(
                ['restaurant_id', 'created_at'],
                'realtime_outbox_tenant_created_index',
            );
        });
    }

    public function down(): void
    {
        if (Schema::hasTable('realtime_outbox_events') && DB::table('realtime_outbox_events')->exists()) {
            throw new RuntimeException(
                'Realtime outbox rollback refused because retained event records exist.',
            );
        }

        Schema::dropIfExists('realtime_outbox_events');
    }
};
