<?php

namespace App\Console\Commands;

use App\Support\Realtime\RealtimeOutboxDispatcher;
use Illuminate\Console\Command;

class DispatchRealtimeOutbox extends Command
{
    protected $signature = 'realtime:outbox:dispatch';

    protected $description = 'Queue due realtime outbox events for delivery.';

    public function handle(RealtimeOutboxDispatcher $dispatcher): int
    {
        if (! config('realtime.enabled', false)) {
            $this->comment('Realtime delivery is disabled; outbox events remain pending.');

            return self::SUCCESS;
        }

        $result = $dispatcher->dispatchDue();
        $this->info("Queued {$result['queued']} realtime outbox event(s).");

        return $result['failed'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}
