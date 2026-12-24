<?php

namespace App\Console\Commands;

use App\Models\RealtimeOutboxEvent;
use App\Support\Realtime\RealtimeOutboxDispatcher;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RetryRealtimeOutboxEvent extends Command
{
    protected $signature = 'realtime:outbox:retry {event-id}';

    protected $description = 'Retry a dead-lettered realtime outbox event by UUID.';

    public function handle(RealtimeOutboxDispatcher $dispatcher): int
    {
        if (! config('realtime.enabled', false)) {
            $this->error('Realtime delivery is disabled; the failed event was not changed.');

            return self::FAILURE;
        }

        $eventId = (string) $this->argument('event-id');
        if (! Str::isUuid($eventId)) {
            $this->error('The event ID must be a UUID.');

            return self::FAILURE;
        }

        $reset = DB::transaction(function () use ($eventId): bool {
            $event = RealtimeOutboxEvent::query()
                ->whereKey($eventId)
                ->lockForUpdate()
                ->first();

            if ($event === null || $event->failed_at === null) {
                return false;
            }

            $event->failed_at = null;
            $event->available_at = now();
            $event->lease_token = null;
            $event->lease_expires_at = null;
            $event->save();

            return true;
        });

        if (! $reset) {
            $this->error('No failed outbox event matched the supplied UUID.');

            return self::FAILURE;
        }

        $result = $dispatcher->dispatchDue($eventId);
        if ($result['failed'] > 0) {
            $this->error('The event is pending retry; queue insertion failed.');

            return self::FAILURE;
        }

        $this->info('The failed event is pending realtime delivery.');

        return self::SUCCESS;
    }
}
