<?php

namespace App\Console\Commands;

use App\Models\RealtimeOutboxEvent;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class PruneRealtimeOutbox extends Command
{
    private const int BATCH_SIZE = 1000;

    protected $signature = 'realtime:outbox:prune';

    protected $description = 'Prune a bounded batch of published realtime outbox events older than 30 days.';

    public function handle(): int
    {
        $cutoff = now()->subDays(30);
        $ids = RealtimeOutboxEvent::query()
            ->whereNotNull('published_at')
            ->where('published_at', '<', $cutoff)
            ->whereNull('failed_at')
            ->whereNull('lease_token')
            ->orderBy('published_at')
            ->orderBy('id')
            ->limit(self::BATCH_SIZE)
            ->pluck('id');

        $deleted = DB::transaction(fn (): int => RealtimeOutboxEvent::query()
            ->whereIn('id', $ids)
            ->whereNotNull('published_at')
            ->where('published_at', '<', $cutoff)
            ->whereNull('failed_at')
            ->whereNull('lease_token')
            ->delete());

        $this->info("Pruned {$deleted} published realtime outbox event(s).");

        return self::SUCCESS;
    }
}
