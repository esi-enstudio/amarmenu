<?php

namespace Tests\Feature\Realtime;

use App\Enums\RealtimeEventType;
use App\Jobs\PublishRealtimeOutboxEvent;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use App\Support\Realtime\RealtimeOutboxWriter;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Broadcasting\Broadcaster;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class RealtimeOutboxRetentionTest extends TestCase
{
    use RefreshDatabase;

    public function test_prune_removes_only_published_events_older_than_thirty_days(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');
        $restaurant = Restaurant::factory()->create();
        $old = $this->createEvent($restaurant, 'old');
        $old->forceFill(['published_at' => now()->subDays(31)])->save();
        $boundary = $this->createEvent($restaurant, 'boundary');
        $boundary->forceFill(['published_at' => now()->subDays(30)])->save();
        $pending = $this->createEvent($restaurant, 'pending');
        $pending->forceFill(['created_at' => now()->subDays(60)])->save();
        $leased = $this->createEvent($restaurant, 'leased');
        $leased->forceFill([
            'created_at' => now()->subDays(60),
            'lease_token' => (string) Str::uuid(),
            'lease_expires_at' => now()->addMinutes(4),
        ])->save();
        $failed = $this->createEvent($restaurant, 'failed');
        $failed->forceFill([
            'created_at' => now()->subDays(60),
            'failed_at' => now()->subDays(20),
        ])->save();

        $this->artisan('realtime:outbox:prune')
            ->assertSuccessful();

        $this->assertDatabaseMissing('realtime_outbox_events', ['id' => $old->id]);
        $this->assertDatabaseHas('realtime_outbox_events', ['id' => $boundary->id]);
        $this->assertDatabaseHas('realtime_outbox_events', ['id' => $pending->id]);
        $this->assertDatabaseHas('realtime_outbox_events', ['id' => $leased->id]);
        $this->assertDatabaseHas('realtime_outbox_events', ['id' => $failed->id]);
    }

    public function test_stale_job_for_a_pruned_event_does_not_broadcast(): void
    {
        config(['realtime.enabled' => true]);
        $event = $this->createEvent(Restaurant::factory()->create(), 'stale');
        $eventId = $event->id;
        $leaseToken = (string) Str::uuid();
        $event->delete();
        $broadcaster = Mockery::mock(Broadcaster::class);
        $broadcaster->shouldNotReceive('broadcast');
        app()->instance(Broadcaster::class, $broadcaster);

        (new PublishRealtimeOutboxEvent($eventId, $leaseToken))
            ->handle();

        $this->assertDatabaseMissing('realtime_outbox_events', ['id' => $eventId]);
    }

    private function createEvent(Restaurant $restaurant, string $suffix): RealtimeOutboxEvent
    {
        return DB::transaction(fn (): RealtimeOutboxEvent => app(RealtimeOutboxWriter::class)->record(
            $restaurant,
            RealtimeEventType::OrderPlaced,
            'order.placed:retention:'.$suffix.':'.Str::uuid(),
            'order',
            (string) Str::uuid(),
        ));
    }
}
