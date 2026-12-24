<?php

namespace App\Support\Realtime;

use App\Jobs\PublishRealtimeOutboxEvent;
use App\Models\RealtimeOutboxEvent;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class RealtimeOutboxDispatcher
{
    private const int BATCH_SIZE = 100;

    private const int CLAIM_LEASE_SECONDS = 240;

    /**
     * @return array{claimed: int, queued: int, failed: int}
     */
    public function dispatchDue(?string $eventId = null): array
    {
        if (! config('realtime.enabled', false)) {
            return ['claimed' => 0, 'queued' => 0, 'failed' => 0];
        }

        $claims = DB::transaction(function () use ($eventId): array {
            $now = now();
            $query = RealtimeOutboxEvent::query()
                ->whereNull('published_at')
                ->whereNull('failed_at')
                ->where('available_at', '<=', $now)
                ->where(function ($query) use ($now): void {
                    $query->whereNull('lease_expires_at')
                        ->orWhere('lease_expires_at', '<=', $now);
                })
                ->orderBy('available_at')
                ->orderBy('id')
                ->limit(self::BATCH_SIZE);

            if ($eventId !== null) {
                $query->whereKey($eventId);
            }

            if (DB::connection()->getDriverName() === 'pgsql') {
                $query->lock('for update skip locked');
            } else {
                $query->lockForUpdate();
            }

            return $query->get()->map(function (RealtimeOutboxEvent $event): array {
                $leaseToken = (string) Str::uuid();
                $event->forceFill([
                    'lease_token' => $leaseToken,
                    'lease_expires_at' => now()->addSeconds(self::CLAIM_LEASE_SECONDS),
                ])->save();

                return ['event_id' => $event->id, 'lease_token' => $leaseToken];
            })->all();
        });

        $queued = 0;
        $failed = 0;

        foreach ($claims as $claim) {
            $job = (new PublishRealtimeOutboxEvent($claim['event_id'], $claim['lease_token']))
                ->onConnection('database')
                ->onQueue('realtime-outbox');

            try {
                Bus::dispatch($job);
                $queued++;
            } catch (Throwable $exception) {
                RealtimeOutboxEvent::query()
                    ->whereKey($claim['event_id'])
                    ->where('lease_token', $claim['lease_token'])
                    ->whereNull('published_at')
                    ->whereNull('failed_at')
                    ->update([
                        'lease_token' => null,
                        'lease_expires_at' => null,
                    ]);
                Log::warning('Realtime outbox queue insertion failed.', [
                    'event_id' => $claim['event_id'],
                    'exception' => $exception::class,
                ]);
                $failed++;
            }
        }

        return [
            'claimed' => count($claims),
            'queued' => $queued,
            'failed' => $failed,
        ];
    }
}
