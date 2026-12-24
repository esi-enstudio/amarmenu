<?php

namespace App\Console\Commands;

use App\Models\RealtimeOutboxEvent;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Throwable;

class ShowRealtimeOutboxStatus extends Command
{
    protected $signature = 'realtime:outbox:status {--json} {--check}';

    protected $description = 'Show realtime outbox delivery health without exposing event data.';

    public function handle(): int
    {
        $now = now();
        $outstanding = RealtimeOutboxEvent::query()
            ->whereNull('published_at')
            ->whereNull('failed_at');
        $pending = (clone $outstanding)
            ->where(function ($query) use ($now): void {
                $query->whereNull('lease_expires_at')
                    ->orWhere('lease_expires_at', '<=', $now);
            })
            ->count();
        $leased = (clone $outstanding)
            ->whereNotNull('lease_token')
            ->where('lease_expires_at', '>', $now)
            ->count();
        $failed = RealtimeOutboxEvent::query()->whereNotNull('failed_at')->count();
        $oldestPending = $outstanding->min('created_at');
        $oldestPendingAge = $oldestPending === null
            ? null
            : max(0, (int) CarbonImmutable::parse($oldestPending)->diffInSeconds($now));
        $lastSuccessfulPublish = RealtimeOutboxEvent::query()->max('published_at');
        $realtimeEnabled = (bool) config('realtime.enabled');
        $reverbReachable = $this->reverbIsReachable();

        $summary = [
            'realtime_enabled' => $realtimeEnabled,
            'pending_count' => $pending,
            'leased_count' => $leased,
            'failed_count' => $failed,
            'oldest_pending_age_seconds' => $oldestPendingAge,
            'last_successful_publish_at' => $lastSuccessfulPublish,
            'reverb_reachable' => $reverbReachable,
        ];

        if ($this->option('json')) {
            $this->line(json_encode($summary, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES));
        } else {
            foreach ($summary as $key => $value) {
                $this->line($key.': '.($value ?? 'none'));
            }
        }

        $unhealthy = $failed > 0
            || ($realtimeEnabled && (
                ($oldestPendingAge !== null && $oldestPendingAge > 60)
                || ! $reverbReachable
            ));

        if ($unhealthy) {
            Log::warning('Realtime outbox health check failed.', [
                'realtime_enabled' => $realtimeEnabled,
                'pending_count' => $pending,
                'leased_count' => $leased,
                'failed_count' => $failed,
                'oldest_pending_age_seconds' => $oldestPendingAge,
                'reverb_reachable' => $reverbReachable,
            ]);
        }

        return $this->option('check') && $unhealthy ? self::FAILURE : self::SUCCESS;
    }

    private function reverbIsReachable(): bool
    {
        $host = config('broadcasting.connections.reverb.options.host');
        $port = config('broadcasting.connections.reverb.options.port');
        if (! is_string($host) || trim($host) === '' || ! is_numeric($port)) {
            return false;
        }

        $port = (int) $port;
        if ($port < 1 || $port > 65535) {
            return false;
        }

        $address = str_contains($host, ':') ? '['.$host.']' : $host;
        try {
            $socket = @stream_socket_client(
                "tcp://{$address}:{$port}",
                $errorCode,
                $errorMessage,
                1,
                STREAM_CLIENT_CONNECT,
            );
        } catch (Throwable) {
            return false;
        }

        if (! is_resource($socket)) {
            return false;
        }

        fclose($socket);

        return true;
    }
}
