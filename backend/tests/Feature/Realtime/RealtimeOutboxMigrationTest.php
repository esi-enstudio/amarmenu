<?php

namespace Tests\Feature\Realtime;

use App\Models\Restaurant;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use RuntimeException;
use Tests\TestCase;

class RealtimeOutboxMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_outbox_table_has_dispatch_indexes_and_a_restrictive_tenant_foreign_key(): void
    {
        $this->assertTrue(Schema::hasTable('realtime_outbox_events'));
        $columns = Schema::getColumnListing('realtime_outbox_events');
        $this->assertEqualsCanonicalizing([
            'id',
            'restaurant_id',
            'event_type',
            'schema_version',
            'aggregate_type',
            'aggregate_id',
            'source_reference',
            'payload',
            'created_at',
            'available_at',
            'delivery_attempts',
            'lease_token',
            'lease_expires_at',
            'published_at',
            'failed_at',
            'last_error',
        ], $columns);

        $indexes = collect(Schema::getIndexes('realtime_outbox_events'))->keyBy('name');
        $this->assertSame(
            ['published_at', 'failed_at', 'available_at', 'lease_expires_at'],
            $indexes->get('realtime_outbox_due_index')['columns'],
        );
        $this->assertSame(
            ['restaurant_id', 'created_at'],
            $indexes->get('realtime_outbox_tenant_created_index')['columns'],
        );

        $foreignKey = collect(Schema::getForeignKeys('realtime_outbox_events'))
            ->first(static fn (array $foreignKey): bool => $foreignKey['foreign_table'] === 'restaurants'
                && $foreignKey['columns'] === ['restaurant_id']);
        $this->assertNotNull($foreignKey);
        $this->assertSame(['restaurant_id'], $foreignKey['columns']);
        $this->assertSame('restaurants', $foreignKey['foreign_table']);
        $this->assertSame('restrict', $foreignKey['on_delete']);
    }

    public function test_down_refuses_to_drop_retained_events_and_restaurant_deletion_is_restricted(): void
    {
        $restaurant = Restaurant::factory()->create();
        $this->insertEvent($restaurant->id);
        $migration = require database_path('migrations/2026_12_24_120614_create_realtime_outbox_events_table.php');

        try {
            $migration->down();
            $this->fail('The migration should refuse to discard retained outbox events.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('retained event records', $exception->getMessage());
        }

        $this->assertTrue(Schema::hasTable('realtime_outbox_events'));
        $this->expectException(QueryException::class);
        DB::table('restaurants')->where('id', $restaurant->id)->delete();
    }

    public function test_empty_outbox_migration_can_be_rolled_back_and_reapplied(): void
    {
        $migration = require database_path('migrations/2026_12_24_120614_create_realtime_outbox_events_table.php');

        $migration->down();
        $this->assertFalse(Schema::hasTable('realtime_outbox_events'));

        $migration->up();
        $this->assertTrue(Schema::hasTable('realtime_outbox_events'));
    }

    private function insertEvent(string $restaurantId): void
    {
        DB::table('realtime_outbox_events')->insert([
            'id' => (string) Str::uuid(),
            'restaurant_id' => $restaurantId,
            'event_type' => 'order.placed',
            'schema_version' => 1,
            'aggregate_type' => 'order',
            'aggregate_id' => (string) Str::uuid(),
            'source_reference' => 'test:'.Str::uuid(),
            'payload' => '{}',
            'created_at' => now(),
            'available_at' => now(),
            'delivery_attempts' => 0,
        ]);
    }
}
