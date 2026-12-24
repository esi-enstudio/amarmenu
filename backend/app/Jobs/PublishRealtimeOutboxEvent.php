<?php

namespace App\Jobs;

use App\Enums\RealtimeEventType;
use App\Models\RealtimeOutboxEvent;
use App\Support\Realtime\RealtimeAccessRevoker;
use App\Support\Realtime\RealtimeOutboxPublisher;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class PublishRealtimeOutboxEvent implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 1;

    public function __construct(
        public readonly string $eventId,
        public readonly string $leaseToken,
    ) {}

    public function handle(): void
    {
        if (! config('realtime.enabled', false)) {
            return;
        }

        $event = DB::transaction(function (): ?RealtimeOutboxEvent {
            $event = RealtimeOutboxEvent::query()
                ->whereKey($this->eventId)
                ->lockForUpdate()
                ->first();

            if (
                $event === null
                || $event->lease_token !== $this->leaseToken
                || $event->lease_expires_at === null
                || $event->lease_expires_at->lessThanOrEqualTo(now())
                || $event->published_at !== null
                || $event->failed_at !== null
            ) {
                return null;
            }

            $event->lease_expires_at = now()->addSeconds(240);
            $event->save();

            return $event;
        });

        if ($event === null) {
            return;
        }

        try {
            if ($event->event_type === RealtimeEventType::StaffAccessRevoked) {
                app(RealtimeAccessRevoker::class)->terminateUserConnections($event->aggregate_id);
            } else {
                app(RealtimeOutboxPublisher::class)->publish($event);
            }
        } catch (Throwable $exception) {
            $this->recordFailure($exception);

            return;
        }

        DB::transaction(fn (): int => RealtimeOutboxEvent::query()
            ->whereKey($this->eventId)
            ->where('lease_token', $this->leaseToken)
            ->whereNull('published_at')
            ->whereNull('failed_at')
            ->update([
                'published_at' => now(),
                'lease_token' => null,
                'lease_expires_at' => null,
            ]));
    }

    private function recordFailure(Throwable $exception): void
    {
        $result = DB::transaction(function () use ($exception): ?array {
            $event = RealtimeOutboxEvent::query()
                ->whereKey($this->eventId)
                ->lockForUpdate()
                ->first();

            if (
                $event === null
                || $event->lease_token !== $this->leaseToken
                || $event->published_at !== null
                || $event->failed_at !== null
            ) {
                return null;
            }

            $attempts = $event->delivery_attempts + 1;
            $event->delivery_attempts = $attempts;
            $event->lease_token = null;
            $event->lease_expires_at = null;
            $event->last_error = $exception::class;

            if ($attempts >= 10) {
                $event->failed_at = now();
                $event->available_at = now();
            } else {
                $baseDelay = min(300, 2 ** $attempts);
                $jitter = random_int(0, max(1, intdiv($baseDelay, 4)));
                $event->available_at = now()->addSeconds(min(300, $baseDelay + $jitter));
            }

            $event->save();

            return [
                'delivery_attempts' => $attempts,
                'dead_lettered' => $event->failed_at !== null,
            ];
        });

        if ($result !== null) {
            $context = [
                'event_id' => $this->eventId,
                'delivery_attempts' => $result['delivery_attempts'],
                'dead_lettered' => $result['dead_lettered'],
                'exception' => $exception::class,
            ];

            if ($result['dead_lettered']) {
                Log::error('Realtime outbox publish failed.', $context);
            } else {
                Log::warning('Realtime outbox publish failed.', $context);
            }
        }
    }
}
