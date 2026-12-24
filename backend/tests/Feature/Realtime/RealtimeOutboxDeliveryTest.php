<?php

namespace Tests\Feature\Realtime;

use App\Enums\RealtimeEventType;
use App\Jobs\PublishRealtimeOutboxEvent;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use App\Support\Realtime\RealtimeOutboxDispatcher;
use App\Support\Realtime\RealtimeOutboxPublisher;
use App\Support\Realtime\RealtimeOutboxWriter;
use Carbon\CarbonImmutable;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Broadcasting\Broadcaster;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class RealtimeOutboxDeliveryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['realtime.enabled' => true]);
    }

    public function test_publish_failure_keeps_event_retryable_without_recording_exception_details(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');
        $event = $this->leasedEvent();
        Log::spy();
        $broadcaster = Mockery::mock(Broadcaster::class);
        $broadcaster->shouldReceive('broadcast')
            ->once()
            ->andThrow(new RuntimeException('secret-reverb-credential'));

        $this->publish($event, $broadcaster);

        $event = $event->fresh();
        $this->assertSame(1, $event->delivery_attempts);
        $this->assertNull($event->published_at);
        $this->assertNull($event->failed_at);
        $this->assertNull($event->lease_token);
        $this->assertSame(RuntimeException::class, $event->last_error);
        Log::shouldHaveReceived('warning')
            ->once()
            ->withArgs(fn (string $message, array $context): bool => $message === 'Realtime outbox publish failed.'
                && ! str_contains(json_encode($context, JSON_THROW_ON_ERROR), 'secret-reverb-credential'));
        $this->assertGreaterThanOrEqual(
            now()->addSeconds(2)->timestamp,
            $event->available_at->timestamp,
        );
        $this->assertLessThanOrEqual(
            now()->addSeconds(3)->timestamp,
            $event->available_at->timestamp,
        );
        $this->assertSame(1, RealtimeOutboxEvent::query()->whereKey($event->id)->count());
    }

    public function test_successful_publish_sends_only_the_generic_envelope_then_marks_event_published(): void
    {
        $event = $this->leasedEvent(RealtimeEventType::OrderPlaced);
        $broadcaster = Mockery::mock(Broadcaster::class);
        $broadcaster->shouldReceive('broadcast')
            ->once()
            ->with(
                [
                    'private-restaurants.'.$event->restaurant_id.'.orders',
                    'private-restaurants.'.$event->restaurant_id.'.kitchen',
                ],
                'realtime.hint',
                ['event_id' => $event->id, 'schema_version' => 1],
            );

        $this->publish($event, $broadcaster);

        $event = $event->fresh();
        $this->assertNotNull($event->published_at);
        $this->assertNull($event->failed_at);
        $this->assertNull($event->lease_token);
        $this->assertSame(0, $event->delivery_attempts);
    }

    public function test_stale_job_claim_token_does_not_publish_or_change_the_current_lease(): void
    {
        $event = $this->leasedEvent();
        $currentToken = $event->lease_token;
        $broadcaster = Mockery::mock(Broadcaster::class);
        $broadcaster->shouldNotReceive('broadcast');
        app()->instance(Broadcaster::class, $broadcaster);

        (new PublishRealtimeOutboxEvent($event->id, (string) Str::uuid()))
            ->handle();

        $event = $event->fresh();
        $this->assertSame($currentToken, $event->lease_token);
        $this->assertNull($event->published_at);
        $this->assertSame(0, $event->delivery_attempts);
    }

    public function test_disabled_job_does_not_resolve_the_broadcaster_or_touch_its_claim(): void
    {
        config(['realtime.enabled' => false]);
        $event = $this->leasedEvent();
        $leaseToken = $event->lease_token;
        $this->app->bind(
            RealtimeOutboxPublisher::class,
            fn (): never => throw new RuntimeException('broadcaster must not be resolved'),
        );
        $job = new PublishRealtimeOutboxEvent($event->id, $leaseToken);

        $this->app->call([$job, 'handle']);

        $event = $event->fresh();
        $this->assertSame($leaseToken, $event->lease_token);
        $this->assertNull($event->published_at);
        $this->assertSame(0, $event->delivery_attempts);
    }

    public function test_event_types_publish_only_generic_hints_to_server_mapped_audiences(): void
    {
        $restaurantId = (string) Str::uuid();
        $cases = [
            RealtimeEventType::OrderPlaced->value => [RealtimeEventType::OrderPlaced, ['orders', 'kitchen']],
            RealtimeEventType::OrderConfirmed->value => [RealtimeEventType::OrderConfirmed, ['orders', 'kitchen']],
            RealtimeEventType::OrderRejected->value => [RealtimeEventType::OrderRejected, ['orders', 'kitchen']],
            RealtimeEventType::OrderCompleted->value => [RealtimeEventType::OrderCompleted, ['orders', 'serving', 'reports']],
            RealtimeEventType::KitchenTaskUpdated->value => [RealtimeEventType::KitchenTaskUpdated, ['kitchen']],
            RealtimeEventType::OrderItemServed->value => [RealtimeEventType::OrderItemServed, ['orders', 'serving']],
            RealtimeEventType::TableStatusUpdated->value => [RealtimeEventType::TableStatusUpdated, ['tables']],
            RealtimeEventType::TableBillCreated->value => [RealtimeEventType::TableBillCreated, ['bills', 'reports']],
            RealtimeEventType::TableBillOrdersAdded->value => [RealtimeEventType::TableBillOrdersAdded, ['bills', 'reports']],
            RealtimeEventType::BillPaymentRecorded->value => [RealtimeEventType::BillPaymentRecorded, ['bills', 'reports']],
            RealtimeEventType::BillPaymentAdjusted->value => [RealtimeEventType::BillPaymentAdjusted, ['bills', 'reports']],
            RealtimeEventType::BillRefundUpdated->value => [RealtimeEventType::BillRefundUpdated, ['bills', 'reports']],
        ];

        foreach ($cases as [$type, $audiences]) {
            $event = new RealtimeOutboxEvent;
            $event->id = (string) Str::uuid();
            $event->restaurant_id = $restaurantId;
            $event->event_type = $type;
            $event->schema_version = 1;
            $event->payload = ['private_note' => 'must never be broadcast'];
            $channels = array_map(
                static fn (string $audience): string => 'private-restaurants.'.$restaurantId.'.'.$audience,
                $audiences,
            );
            $broadcaster = Mockery::mock(Broadcaster::class);
            $broadcaster->shouldReceive('broadcast')
                ->once()
                ->with(
                    $channels,
                    'realtime.hint',
                    ['event_id' => $event->id, 'schema_version' => 1],
                );

            (new RealtimeOutboxPublisher($broadcaster))->publish($event);
        }

        $controlEvent = new RealtimeOutboxEvent;
        $controlEvent->id = (string) Str::uuid();
        $controlEvent->restaurant_id = $restaurantId;
        $controlEvent->event_type = RealtimeEventType::StaffAccessRevoked;
        $controlEvent->schema_version = 1;
        $controlBroadcaster = Mockery::mock(Broadcaster::class);
        $controlBroadcaster->shouldNotReceive('broadcast');

        try {
            (new RealtimeOutboxPublisher($controlBroadcaster))->publish($controlEvent);
            $this->fail('Control-only events must never be broadcast.');
        } catch (\LogicException) {
        }
    }

    public function test_tenth_publish_failure_dead_letters_but_retains_the_event(): void
    {
        $event = $this->leasedEvent();
        Log::spy();

        for ($attempt = 1; $attempt <= 10; $attempt++) {
            $event->forceFill([
                'lease_token' => (string) Str::uuid(),
                'lease_expires_at' => now()->addMinutes(4),
            ])->save();
            $this->publish($event->fresh(), Mockery::mock(Broadcaster::class)
                ->shouldReceive('broadcast')
                ->once()
                ->andThrow(new RuntimeException('secret-reverb-credential'))
                ->getMock());
            $event = $event->fresh();
            CarbonImmutable::setTestNow($event->available_at);
        }

        $this->assertSame(10, $event->delivery_attempts);
        $this->assertNotNull($event->failed_at);
        $this->assertNull($event->lease_token);
        $this->assertSame(RuntimeException::class, $event->last_error);
        $this->assertSame(1, RealtimeOutboxEvent::query()->whereKey($event->id)->count());
        Log::shouldHaveReceived('error')
            ->once()
            ->withArgs(fn (string $message, array $context): bool => $message === 'Realtime outbox publish failed.'
                && $context['dead_lettered'] === true
                && ! str_contains(json_encode($context, JSON_THROW_ON_ERROR), 'secret-reverb-credential'));
    }

    public function test_dispatcher_claims_due_events_and_queues_only_id_and_lease_on_the_database_queue(): void
    {
        $event = $this->leasedEvent();
        $event->forceFill([
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        Bus::fake();

        $result = app(RealtimeOutboxDispatcher::class)->dispatchDue();

        $claimed = $event->fresh();
        $this->assertSame(1, $result['queued']);
        $this->assertSame(0, $result['failed']);
        $this->assertNotNull($claimed->lease_token);
        $this->assertNotNull($claimed->lease_expires_at);
        Bus::assertDispatched(
            PublishRealtimeOutboxEvent::class,
            fn (PublishRealtimeOutboxEvent $job): bool => $job->eventId === $event->id
                && $job->leaseToken === $claimed->lease_token
                && $job->connection === 'database'
                && $job->queue === 'realtime-outbox',
        );
    }

    public function test_disabled_dispatcher_leaves_pending_events_unleased(): void
    {
        $event = $this->leasedEvent();
        $event->forceFill([
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        config(['realtime.enabled' => false]);
        Bus::fake();

        $result = app(RealtimeOutboxDispatcher::class)->dispatchDue();

        $this->assertSame(0, $result['queued']);
        $this->assertSame(0, $result['failed']);
        $this->assertNull($event->fresh()->lease_token);
        Bus::assertNothingDispatched();
    }

    public function test_failed_queue_insert_releases_the_claim_without_counting_a_publish_attempt(): void
    {
        $event = $this->leasedEvent();
        $event->forceFill([
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        Log::spy();
        Bus::shouldReceive('dispatch')
            ->once()
            ->andThrow(new RuntimeException('secret-queue-credential'));

        $result = app(RealtimeOutboxDispatcher::class)->dispatchDue();

        $event = $event->fresh();
        $this->assertSame(1, $result['failed']);
        $this->assertNull($event->lease_token);
        $this->assertNull($event->lease_expires_at);
        $this->assertSame(0, $event->delivery_attempts);
        $this->assertNull($event->last_error);
        Log::shouldHaveReceived('warning')
            ->once()
            ->withArgs(fn (string $message, array $context): bool => $message === 'Realtime outbox queue insertion failed.'
                && ! str_contains(json_encode($context, JSON_THROW_ON_ERROR), 'secret-queue-credential'));
    }

    public function test_status_json_has_only_safe_summary_and_check_uses_pending_age_boundary(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');
        $event = $this->leasedEvent();
        $event->forceFill([
            'created_at' => now()->subSeconds(60),
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        $server = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
        $this->assertIsResource($server);
        $address = stream_socket_get_name($server, false);
        $port = (int) substr($address, strrpos($address, ':') + 1);
        config([
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => $port,
        ]);

        try {
            $exitCode = Artisan::call('realtime:outbox:status', ['--json' => true, '--check' => true]);
            $output = Artisan::output();
            $summary = json_decode($output, true, flags: JSON_THROW_ON_ERROR);
            $this->assertSame(0, $exitCode);
            $this->assertTrue($summary['realtime_enabled']);
            $this->assertSame(1, $summary['pending_count']);
            $this->assertSame(0, $summary['leased_count']);
            $this->assertSame(0, $summary['failed_count']);
            $this->assertSame(60, $summary['oldest_pending_age_seconds']);
            $this->assertTrue($summary['reverb_reachable']);
            $this->assertStringNotContainsString($event->id, $output);
            $this->assertStringNotContainsString('payload', $output);
            $this->assertStringNotContainsString('secret', $output);

            $event->forceFill(['created_at' => now()->subSeconds(61)])->save();
            $this->assertSame(
                1,
                Artisan::call('realtime:outbox:status', ['--json' => true, '--check' => true]),
            );
        } finally {
            fclose($server);
        }
    }

    public function test_status_check_passes_when_realtime_is_disabled_and_reverb_is_unreachable(): void
    {
        CarbonImmutable::setTestNow('2026-12-24 12:00:00 UTC');
        $event = $this->leasedEvent();
        $event->forceFill([
            'created_at' => now()->subSeconds(61),
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        config([
            'realtime.enabled' => false,
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => 1,
        ]);
        Log::spy();

        $exitCode = Artisan::call('realtime:outbox:status', ['--json' => true, '--check' => true]);
        $output = Artisan::output();
        $summary = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        $this->assertSame(0, $exitCode);
        $this->assertFalse($summary['realtime_enabled']);
        $this->assertFalse($summary['reverb_reachable']);
        $this->assertSame(1, $summary['pending_count']);
        $this->assertSame(0, $summary['failed_count']);
        $this->assertSame(61, $summary['oldest_pending_age_seconds']);
        $this->assertStringNotContainsString($event->id, $output);
        Log::shouldNotHaveReceived('warning');
    }

    public function test_retry_command_preserves_history_and_requeues_the_same_event(): void
    {
        $event = $this->leasedEvent();
        $event->forceFill([
            'delivery_attempts' => 10,
            'failed_at' => now(),
            'last_error' => RuntimeException::class,
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        Bus::fake();

        $exitCode = Artisan::call('realtime:outbox:retry', ['event-id' => $event->id]);

        $event = $event->fresh();
        $this->assertSame(0, $exitCode);
        $this->assertSame(10, $event->delivery_attempts);
        $this->assertNull($event->failed_at);
        $this->assertSame(RuntimeException::class, $event->last_error);
        $this->assertNotNull($event->lease_token);
        Bus::assertDispatched(
            PublishRealtimeOutboxEvent::class,
            fn (PublishRealtimeOutboxEvent $job): bool => $job->eventId === $event->id
                && $job->leaseToken === $event->lease_token,
        );
    }

    public function test_retry_delivery_publishes_only_the_selected_failed_event(): void
    {
        $failedEvent = $this->leasedEvent();
        $failedEvent->forceFill([
            'delivery_attempts' => 10,
            'failed_at' => now(),
            'last_error' => RuntimeException::class,
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        $otherEvent = $this->leasedEvent();
        $otherEvent->forceFill([
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        Bus::fake();

        $this->assertSame(
            0,
            Artisan::call('realtime:outbox:retry', ['event-id' => $failedEvent->id]),
        );
        $failedEvent = $failedEvent->fresh();
        $broadcaster = Mockery::mock(Broadcaster::class);
        $broadcaster->shouldReceive('broadcast')
            ->once()
            ->with(
                [
                    'private-restaurants.'.$failedEvent->restaurant_id.'.orders',
                    'private-restaurants.'.$failedEvent->restaurant_id.'.kitchen',
                ],
                'realtime.hint',
                ['event_id' => $failedEvent->id, 'schema_version' => 1],
            );
        $this->publish($failedEvent, $broadcaster);

        $this->assertNotNull($failedEvent->fresh()->published_at);
        $this->assertNull($failedEvent->fresh()->failed_at);
        $this->assertSame(10, $failedEvent->fresh()->delivery_attempts);
        $this->assertNull($otherEvent->fresh()->published_at);
        $this->assertNull($otherEvent->fresh()->lease_token);
    }

    public function test_status_check_fails_for_dead_letters_and_unreachable_reverb_without_identifiers(): void
    {
        $event = $this->leasedEvent();
        $event->forceFill([
            'failed_at' => now(),
            'lease_token' => null,
            'lease_expires_at' => null,
        ])->save();
        config([
            'broadcasting.connections.reverb.options.host' => '127.0.0.1',
            'broadcasting.connections.reverb.options.port' => 1,
        ]);

        $exitCode = Artisan::call('realtime:outbox:status', ['--json' => true, '--check' => true]);
        $output = Artisan::output();
        $summary = json_decode($output, true, flags: JSON_THROW_ON_ERROR);

        $this->assertSame(1, $exitCode);
        $this->assertSame(1, $summary['failed_count']);
        $this->assertFalse($summary['reverb_reachable']);
        $this->assertStringNotContainsString($event->id, $output);
    }

    public function test_outbox_schedule_is_bounded_and_does_not_use_cache_mutexes(): void
    {
        $events = collect(app(Schedule::class)->events());
        $dispatch = $events->first(
            fn ($event): bool => str_contains($event->command ?? '', 'realtime:outbox:dispatch'),
        );
        $prune = $events->first(
            fn ($event): bool => str_contains($event->command ?? '', 'realtime:outbox:prune'),
        );

        $this->assertNotNull($dispatch);
        $this->assertSame(10, $dispatch->repeatSeconds);
        $this->assertFalse($dispatch->withoutOverlapping);
        $this->assertNotNull($prune);
        $this->assertSame('0 2 * * *', $prune->expression);
        $this->assertFalse($prune->withoutOverlapping);
    }

    private function leasedEvent(
        RealtimeEventType $type = RealtimeEventType::OrderPlaced,
        int $attempts = 0,
    ): RealtimeOutboxEvent {
        $restaurant = Restaurant::factory()->create();
        $event = DB::transaction(fn (): RealtimeOutboxEvent => app(RealtimeOutboxWriter::class)->record(
            $restaurant,
            $type,
            $type->value.':test:'.Str::uuid(),
            'order',
            (string) Str::uuid(),
        ));
        $event->forceFill([
            'delivery_attempts' => $attempts,
            'lease_token' => (string) Str::uuid(),
            'lease_expires_at' => now()->addMinutes(4),
        ])->save();

        return $event->fresh();
    }

    private function publish(RealtimeOutboxEvent $event, Broadcaster $broadcaster): void
    {
        app()->instance(Broadcaster::class, $broadcaster);

        (new PublishRealtimeOutboxEvent($event->id, $event->lease_token))
            ->handle();
    }
}
