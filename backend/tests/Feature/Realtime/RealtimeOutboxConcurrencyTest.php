<?php

namespace Tests\Feature\Realtime;

use App\Enums\RealtimeEventType;
use App\Jobs\PublishRealtimeOutboxEvent;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use App\Support\Realtime\RealtimeOutboxDispatcher;
use App\Support\Realtime\RealtimeOutboxWriter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class RealtimeOutboxConcurrencyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['realtime.enabled' => true]);
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }

        $connection = config('database.connections.'.DB::getDefaultConnection());
        config([
            'database.connections.outbox_dispatcher' => $connection,
            'database.connections.outbox_producer' => $connection,
            'database.connections.outbox_worker' => $connection,
            'database.default' => 'outbox_dispatcher',
        ]);
        DB::purge('outbox_dispatcher');
        DB::purge('outbox_producer');
        DB::purge('outbox_worker');
    }

    public function test_expired_claim_is_recovered_with_a_new_lease_token(): void
    {
        Bus::fake();
        $event = $this->createEvent();
        $oldToken = (string) Str::uuid();
        $event->forceFill([
            'available_at' => now()->subMinute(),
            'lease_token' => $oldToken,
            'lease_expires_at' => now()->subSecond(),
        ])->save();

        $result = app(RealtimeOutboxDispatcher::class)->dispatchDue();

        $event = $event->fresh();
        $this->assertSame(1, $result['queued']);
        $this->assertNotSame($oldToken, $event->lease_token);
        $this->assertTrue($event->lease_expires_at->isFuture());
        Bus::assertDispatched(
            PublishRealtimeOutboxEvent::class,
            fn (PublishRealtimeOutboxEvent $job): bool => $job->eventId === $event->id
                && $job->leaseToken === $event->lease_token,
        );
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->deleteCommittedRestaurant($event->restaurant_id);
        }
    }

    public function test_postgres_dispatcher_skips_a_row_locked_by_another_worker(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Concurrent outbox claiming requires PostgreSQL.');
        }

        Bus::fake();
        $event = $this->createCommittedEvent();
        $lockConnection = DB::connection('outbox_worker');
        $lockConnection->beginTransaction();
        $lockConnection->table('realtime_outbox_events')
            ->where('id', $event->id)
            ->lockForUpdate()
            ->first();

        try {
            $contendingResult = app(RealtimeOutboxDispatcher::class)->dispatchDue();
            $this->assertSame(0, $contendingResult['claimed']);
            $this->assertNull(
                DB::connection('outbox_producer')
                    ->table('realtime_outbox_events')
                    ->where('id', $event->id)
                    ->value('lease_token'),
            );

            $lockConnection->commit();
            $result = app(RealtimeOutboxDispatcher::class)->dispatchDue();
            $this->assertSame(1, $result['claimed']);
            $this->assertSame(1, $result['queued']);
            $this->assertNotNull(
                DB::connection('outbox_producer')
                    ->table('realtime_outbox_events')
                    ->where('id', $event->id)
                    ->value('lease_token'),
            );
        } finally {
            if ($lockConnection->transactionLevel() > 0) {
                $lockConnection->commit();
            }
            $this->deleteCommittedRestaurant($event->restaurant_id);
        }
    }

    public function test_postgres_dispatcher_cannot_claim_an_uncommitted_event(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Independent commit visibility requires PostgreSQL.');
        }

        Bus::fake();
        $restaurant = Restaurant::factory()->make();
        $restaurant->setConnection('outbox_producer');
        $restaurant->save();
        $producer = DB::connection('outbox_producer');
        $producer->beginTransaction();
        $event = app(RealtimeOutboxWriter::class)->record(
            $restaurant,
            RealtimeEventType::OrderPlaced,
            'order.placed:uncommitted:'.$restaurant->id,
            'order',
            (string) Str::uuid(),
        );

        try {
            $uncommittedResult = app(RealtimeOutboxDispatcher::class)->dispatchDue();
            $this->assertSame(0, $uncommittedResult['claimed']);
            $this->assertFalse(
                DB::connection()->table('realtime_outbox_events')->where('id', $event->id)->exists(),
            );

            $producer->commit();
            $committedResult = app(RealtimeOutboxDispatcher::class)->dispatchDue();
            $this->assertSame(1, $committedResult['claimed']);
            $this->assertSame(1, $committedResult['queued']);
        } finally {
            if ($producer->transactionLevel() > 0) {
                $producer->rollBack();
            }
            $this->deleteCommittedRestaurant($restaurant->id);
        }
    }

    public function test_postgres_claim_is_committed_before_queue_insertion(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Independent queue visibility requires PostgreSQL.');
        }

        $event = $this->createCommittedEvent();
        $producer = DB::connection('outbox_producer');
        Bus::shouldReceive('dispatch')
            ->once()
            ->withArgs(function (PublishRealtimeOutboxEvent $job) use ($event, $producer): bool {
                $storedToken = $producer->table('realtime_outbox_events')
                    ->where('id', $event->id)
                    ->value('lease_token');

                return $job->eventId === $event->id
                    && $storedToken === $job->leaseToken;
            });

        try {
            $result = app(RealtimeOutboxDispatcher::class)->dispatchDue();
            $this->assertSame(1, $result['queued']);
        } finally {
            $this->deleteCommittedRestaurant($event->restaurant_id);
        }
    }

    private function createEvent(): RealtimeOutboxEvent
    {
        $restaurant = Restaurant::factory()->create();

        return DB::transaction(fn (): RealtimeOutboxEvent => app(RealtimeOutboxWriter::class)->record(
            $restaurant,
            RealtimeEventType::OrderPlaced,
            'order.placed:test:'.$restaurant->id,
            'order',
            (string) Str::uuid(),
        ));
    }

    private function createCommittedEvent(): RealtimeOutboxEvent
    {
        $restaurant = Restaurant::factory()->make();
        $restaurant->setConnection('outbox_producer');
        $restaurant->save();
        $writer = app(RealtimeOutboxWriter::class);
        $event = DB::connection('outbox_producer')->transaction(fn (): RealtimeOutboxEvent => $writer->record(
            $restaurant,
            RealtimeEventType::OrderPlaced,
            'order.placed:concurrency:'.$restaurant->id,
            'order',
            (string) Str::uuid(),
        ));

        return $event;
    }

    private function deleteCommittedRestaurant(string $restaurantId): void
    {
        $connection = DB::connection('outbox_producer');
        $connection->table('realtime_outbox_events')
            ->where('restaurant_id', $restaurantId)
            ->delete();
        $connection->table('restaurants')->where('id', $restaurantId)->delete();
    }
}
