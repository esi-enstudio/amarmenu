<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->string('kitchen_status')->default('waiting');
            $table->string('payment_status')->default('unpaid');
            $table->decimal('discount_amount', 12, 2)->default(0);
            $table->decimal('tax_amount', 12, 2)->default(0);
            $table->decimal('service_charge_amount', 12, 2)->default(0);
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->text('rejection_reason')->nullable();
        });

        Schema::table('restaurant_tables', function (Blueprint $table): void {
            $table->string('status')->default('available');
        });

        Schema::table('cart_items', function (Blueprint $table): void {
            $table->text('special_instructions')->nullable();
        });

        Schema::table('order_items', function (Blueprint $table): void {
            $table->text('special_instructions')->nullable();
            $table->unsignedInteger('served_quantity')->default(0);
        });

        Schema::create('order_status_histories', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('order_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('from_status')->nullable();
            $table->string('to_status');
            $table->string('source')->default('workflow');
            $table->json('metadata')->nullable();
            $table->timestamp('created_at');

            $table->index(['restaurant_id', 'order_id', 'created_at']);
        });

        Schema::create('kitchen_stations', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->boolean('is_general')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['restaurant_id', 'name']);
            $table->index(['restaurant_id', 'is_active']);
        });

        Schema::create('menu_product_kitchen_station', function (Blueprint $table): void {
            $table->foreignUuid('menu_product_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('kitchen_station_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['menu_product_id', 'kitchen_station_id']);
        });

        Schema::create('kitchen_tasks', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('order_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('order_item_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('kitchen_station_id')->constrained()->restrictOnDelete();
            $table->string('station_name');
            $table->string('status')->default('pending');
            $table->timestamps();

            $table->unique(['order_item_id', 'kitchen_station_id']);
            $table->index(['restaurant_id', 'status', 'created_at']);
            $table->index(['restaurant_id', 'order_id']);
        });

        Schema::create('order_item_status_histories', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('order_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('order_item_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('kitchen_task_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignUuid('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('workflow');
            $table->string('from_status')->nullable();
            $table->string('to_status');
            $table->unsignedInteger('quantity')->nullable();
            $table->string('source')->default('workflow');
            $table->timestamp('created_at');

            $table->index(['restaurant_id', 'order_item_id', 'created_at']);
        });

        Schema::create('order_idempotency_keys', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('key', 255);
            $table->char('request_hash', 64);
            $table->foreignUuid('order_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['restaurant_id', 'key']);
        });

        DB::table('orders')
            ->whereIn('status', ['preparing', 'ready', 'served'])
            ->update(['kitchen_status' => 'accepted']);

        DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.status', 'served')
            ->update(['order_items.served_quantity' => DB::raw('order_items.quantity')]);

        DB::table('restaurant_tables')
            ->whereExists(function ($query): void {
                $query->selectRaw('1')
                    ->from('orders')
                    ->whereColumn('orders.restaurant_table_id', 'restaurant_tables.id')
                    ->whereNotIn('orders.status', ['completed', 'rejected', 'cancelled']);
            })
            ->update(['status' => 'occupied']);

        $generalStationIds = [];
        foreach (DB::table('orders')->distinct()->select('restaurant_id')->cursor() as $restaurant) {
            $stationId = (string) Str::uuid();
            DB::table('kitchen_stations')->insert([
                'id' => $stationId,
                'restaurant_id' => $restaurant->restaurant_id,
                'name' => 'General Kitchen',
                'is_general' => true,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $generalStationIds[$restaurant->restaurant_id] = $stationId;
        }

        foreach (DB::table('orders')->select(['id', 'restaurant_id', 'status'])->orderBy('id')->cursor() as $order) {
            DB::table('order_status_histories')->insert([
                'id' => (string) Str::uuid(),
                'restaurant_id' => $order->restaurant_id,
                'order_id' => $order->id,
                'actor_id' => null,
                'from_status' => null,
                'to_status' => $order->status,
                'source' => 'legacy_backfill',
                'metadata' => json_encode(['legacy_status' => $order->status], JSON_THROW_ON_ERROR),
                'created_at' => now(),
            ]);

            $generalStationId = $generalStationIds[$order->restaurant_id];

            $taskStatus = match ($order->status) {
                'preparing' => 'preparing',
                'ready', 'served' => 'ready',
                default => 'pending',
            };

            foreach (DB::table('order_items')
                ->where('order_id', $order->id)
                ->orderBy('id')
                ->cursor(['id', 'restaurant_id', 'quantity']) as $item) {
                $taskId = (string) Str::uuid();
                DB::table('kitchen_tasks')->insert([
                    'id' => $taskId,
                    'restaurant_id' => $item->restaurant_id,
                    'order_id' => $order->id,
                    'order_item_id' => $item->id,
                    'kitchen_station_id' => $generalStationId,
                    'station_name' => 'General Kitchen',
                    'status' => $taskStatus,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                if ($taskStatus !== 'pending') {
                    DB::table('order_item_status_histories')->insert([
                        'id' => (string) Str::uuid(),
                        'restaurant_id' => $item->restaurant_id,
                        'order_id' => $order->id,
                        'order_item_id' => $item->id,
                        'kitchen_task_id' => $taskId,
                        'actor_id' => null,
                        'workflow' => 'preparation',
                        'from_status' => null,
                        'to_status' => $taskStatus,
                        'quantity' => null,
                        'source' => 'legacy_backfill',
                        'created_at' => now(),
                    ]);
                }

                if ($order->status === 'served') {
                    DB::table('order_item_status_histories')->insert([
                        'id' => (string) Str::uuid(),
                        'restaurant_id' => $item->restaurant_id,
                        'order_id' => $order->id,
                        'order_item_id' => $item->id,
                        'kitchen_task_id' => null,
                        'actor_id' => null,
                        'workflow' => 'serving',
                        'from_status' => null,
                        'to_status' => 'served',
                        'quantity' => $item->quantity,
                        'source' => 'legacy_backfill',
                        'created_at' => now(),
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_idempotency_keys');
        Schema::dropIfExists('order_item_status_histories');
        Schema::dropIfExists('kitchen_tasks');
        Schema::dropIfExists('menu_product_kitchen_station');
        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('kitchen_stations');

        Schema::table('order_items', function (Blueprint $table): void {
            $table->dropColumn(['special_instructions', 'served_quantity']);
        });

        Schema::table('cart_items', function (Blueprint $table): void {
            $table->dropColumn('special_instructions');
        });

        Schema::table('restaurant_tables', function (Blueprint $table): void {
            $table->dropColumn('status');
        });

        Schema::table('orders', function (Blueprint $table): void {
            $table->dropColumn([
                'kitchen_status',
                'payment_status',
                'discount_amount',
                'tax_amount',
                'service_charge_amount',
                'confirmed_at',
                'rejected_at',
                'completed_at',
                'rejection_reason',
            ]);
        });
    }
};
