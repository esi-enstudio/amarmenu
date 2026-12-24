<?php

namespace Tests\Feature\Realtime;

use App\Enums\RealtimeEventType;
use App\Models\Restaurant;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Database\Connection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class RealtimeOutboxPostgresTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('PostgreSQL outbox concurrency checks require PostgreSQL.');
        }

        $connection = config('database.connections.'.DB::getDefaultConnection());
        config([
            'database.connections.outbox_producer' => $connection,
            'database.connections.outbox_worker' => $connection,
        ]);
        DB::purge('outbox_producer');
        DB::purge('outbox_worker');
    }

    public function test_worker_connection_cannot_read_an_event_until_the_producer_commits(): void
    {
        $restaurant = $this->createCommittedRestaurant();
        $producer = DB::connection('outbox_producer');
        $worker = DB::connection('outbox_worker');
        $sourceReference = 'order.placed:test:visibility-'.$restaurant->id;
        $aggregateId = (string) Str::uuid();
        $eventId = null;

        try {
            $producer->beginTransaction();
            $event = app(RealtimeOutboxWriter::class)->record(
                $restaurant,
                RealtimeEventType::OrderPlaced,
                $sourceReference,
                'order',
                $aggregateId,
            );
            $eventId = $event->id;

            $this->assertFalse(
                $worker->table('realtime_outbox_events')->where('id', $eventId)->exists(),
            );

            $producer->commit();
            $this->assertTrue(
                $worker->table('realtime_outbox_events')->where('id', $eventId)->exists(),
            );
        } finally {
            if ($producer->transactionLevel() > 0) {
                $producer->rollBack();
            }
            $this->deleteCommittedRestaurant($restaurant->id);
        }
    }

    public function test_concurrent_matching_source_reference_returns_the_existing_event(): void
    {
        $restaurant = $this->createCommittedRestaurant();
        $producer = DB::connection('outbox_producer');
        $worker = DB::connection('outbox_worker');
        $sourceReference = 'order.placed:test:race-'.$restaurant->id;
        $aggregateId = (string) Str::uuid();
        $eventId = null;
        $process = new Process(
            [PHP_BINARY, '-r', $this->concurrentWriterScript()],
            base_path(),
            [
                'OUTBOX_RESTAURANT_ID' => $restaurant->id,
                'OUTBOX_SOURCE_REFERENCE' => $sourceReference,
                'OUTBOX_AGGREGATE_ID' => $aggregateId,
            ],
        );
        $processStarted = false;
        $lockObserved = false;
        $childOutput = '';

        try {
            $producer->beginTransaction();
            $event = app(RealtimeOutboxWriter::class)->record(
                $restaurant,
                RealtimeEventType::OrderPlaced,
                $sourceReference,
                'order',
                $aggregateId,
            );
            $eventId = $event->id;

            try {
                $process->start();
                $processStarted = true;
                $deadline = microtime(true) + 10;
                $childPid = null;
                while ($childPid === null && microtime(true) < $deadline && $process->isRunning()) {
                    $childOutput .= $process->getIncrementalOutput();
                    if (preg_match('/PID:(\d+)/', $childOutput, $matches) === 1) {
                        $childPid = (int) $matches[1];
                    } else {
                        usleep(10_000);
                    }
                }

                if ($childPid !== null) {
                    $lockObserved = $this->waitForLock($worker, $childPid);
                }
            } finally {
                if ($producer->transactionLevel() > 0) {
                    $producer->commit();
                }
                if ($processStarted) {
                    $process->wait();
                    $childOutput .= $process->getOutput();
                }
            }

            $this->assertTrue($lockObserved, 'The competing writer did not block on the unique source reference.');
            $this->assertTrue($process->isSuccessful(), $process->getErrorOutput());
            $this->assertStringContainsString('EVENT:'.$eventId, $childOutput);
            $this->assertSame(
                1,
                $worker->table('realtime_outbox_events')
                    ->where('source_reference', $sourceReference)
                    ->count(),
            );
        } finally {
            if ($producer->transactionLevel() > 0) {
                $producer->rollBack();
            }
            if ($processStarted && $process->isRunning()) {
                $process->wait();
            }
            $this->deleteCommittedRestaurant($restaurant->id);
        }
    }

    public function test_due_scan_uses_the_composite_index_with_representative_rows(): void
    {
        $restaurant = $this->createCommittedRestaurant();
        $connection = DB::connection('outbox_producer');

        try {
            $now = now()->toDateTimeString();
            for ($offset = 0; $offset < 5000; $offset += 250) {
                $rows = [];
                for ($index = $offset; $index < $offset + 250; $index++) {
                    $id = (string) Str::uuid();
                    $rows[] = [
                        'id' => $id,
                        'restaurant_id' => $restaurant->id,
                        'event_type' => 'order.placed',
                        'schema_version' => 1,
                        'aggregate_type' => 'order',
                        'aggregate_id' => (string) Str::uuid(),
                        'source_reference' => 'query-plan:'.$index.':'.$id,
                        'payload' => '[]',
                        'created_at' => $now,
                        'available_at' => $now,
                        'delivery_attempts' => 0,
                        'published_at' => $index < 25 ? null : $now,
                    ];
                }
                $connection->table('realtime_outbox_events')->insert($rows);
            }

            $connection->statement('ANALYZE realtime_outbox_events');
            $explain = $connection->selectOne(
                'EXPLAIN (FORMAT JSON) SELECT id FROM realtime_outbox_events
                 WHERE published_at IS NULL
                   AND failed_at IS NULL
                   AND available_at <= CURRENT_TIMESTAMP
                   AND (lease_expires_at IS NULL OR lease_expires_at <= CURRENT_TIMESTAMP)
                 ORDER BY available_at, id
                 LIMIT 100',
            );
            $plan = json_encode(json_decode($explain->{'QUERY PLAN'}, true, flags: JSON_THROW_ON_ERROR));

            $this->assertStringContainsString('realtime_outbox_due_index', $plan);
        } finally {
            $this->deleteCommittedRestaurant($restaurant->id);
        }
    }

    private function createCommittedRestaurant(): Restaurant
    {
        $restaurant = Restaurant::factory()->make();
        $restaurant->setConnection('outbox_producer');
        $restaurant->save();

        return $restaurant;
    }

    private function deleteCommittedRestaurant(string $restaurantId): void
    {
        $connection = DB::connection('outbox_producer');
        $connection->table('realtime_outbox_events')->where('restaurant_id', $restaurantId)->delete();
        $connection->table('restaurants')->where('id', $restaurantId)->delete();
    }

    private function waitForLock(Connection $connection, int $pid): bool
    {
        $deadline = microtime(true) + 10;
        do {
            $activity = $connection->selectOne(
                'SELECT wait_event_type FROM pg_stat_activity WHERE pid = ?',
                [$pid],
            );
            if ($activity?->wait_event_type === 'Lock') {
                return true;
            }
            usleep(10_000);
        } while (microtime(true) < $deadline);

        return false;
    }

    private function concurrentWriterScript(): string
    {
        return <<<'PHP'
            require getcwd().'/vendor/autoload.php';
            $app = require getcwd().'/bootstrap/app.php';
            $app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();
            $connection = \Illuminate\Support\Facades\DB::connection();
            $connection->beginTransaction();
            $pid = $connection->selectOne('SELECT pg_backend_pid() AS pid')->pid;
            fwrite(STDOUT, "PID:{$pid}\n");
            fflush(STDOUT);
            try {
                $restaurant = \App\Models\Restaurant::query()->findOrFail(getenv('OUTBOX_RESTAURANT_ID'));
                $event = app(\App\Support\Realtime\RealtimeOutboxWriter::class)->record(
                    $restaurant,
                    \App\Enums\RealtimeEventType::OrderPlaced,
                    getenv('OUTBOX_SOURCE_REFERENCE'),
                    'order',
                    getenv('OUTBOX_AGGREGATE_ID'),
                );
                $connection->commit();
                fwrite(STDOUT, "EVENT:{$event->id}\n");
            } catch (\Throwable $exception) {
                if ($connection->transactionLevel() > 0) {
                    $connection->rollBack();
                }
                fwrite(STDERR, $exception::class.': '.$exception->getMessage());
                exit(1);
            }
            PHP;
    }
}
