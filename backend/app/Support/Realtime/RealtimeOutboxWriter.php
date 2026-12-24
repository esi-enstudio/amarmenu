<?php

namespace App\Support\Realtime;

use App\Enums\RealtimeEventType;
use App\Models\RealtimeOutboxEvent;
use App\Models\Restaurant;
use DomainException;
use Illuminate\Support\Str;
use InvalidArgumentException;
use LogicException;
use RuntimeException;

class RealtimeOutboxWriter
{
    /**
     * @param  array<string, mixed>  $payload
     */
    public function record(
        Restaurant $restaurant,
        RealtimeEventType $type,
        string $sourceReference,
        string $aggregateType,
        string $aggregateId,
        array $payload = [],
    ): RealtimeOutboxEvent {
        $connection = $restaurant->getConnection();
        if ($connection->transactionLevel() < 1) {
            throw new LogicException('Realtime outbox events must be written inside the domain transaction.');
        }

        if (
            $sourceReference === ''
            || strlen($sourceReference) > 191
            || preg_match('/\A[a-z0-9._:-]+\z/', $sourceReference) !== 1
            || $aggregateType === ''
            || strlen($aggregateType) > 64
            || preg_match('/\A[a-z_]+\z/', $aggregateType) !== 1
            || $aggregateId === ''
            || strlen($aggregateId) > 64
        ) {
            throw new InvalidArgumentException('Realtime outbox source and aggregate identifiers are invalid.');
        }

        $unknownPayloadKeys = array_diff(array_keys($payload), $type->allowedPayloadKeys());
        if ($unknownPayloadKeys !== []) {
            throw new InvalidArgumentException('Realtime outbox payload contains unsupported fields.');
        }

        $now = now();
        $connection->table('realtime_outbox_events')->insertOrIgnore([
            'id' => (string) Str::uuid(),
            'restaurant_id' => $restaurant->id,
            'event_type' => $type->value,
            'schema_version' => 1,
            'aggregate_type' => $aggregateType,
            'aggregate_id' => $aggregateId,
            'source_reference' => $sourceReference,
            'payload' => json_encode($payload, JSON_THROW_ON_ERROR),
            'created_at' => $now,
            'available_at' => $now,
            'delivery_attempts' => 0,
        ]);

        $event = RealtimeOutboxEvent::on($connection->getName())
            ->where('source_reference', $sourceReference)
            ->first();
        if ($event === null) {
            throw new RuntimeException('Realtime outbox event was not persisted.');
        }

        if (
            $event->restaurant_id !== $restaurant->id
            || $event->event_type !== $type
            || $event->aggregate_type !== $aggregateType
            || $event->aggregate_id !== $aggregateId
            || $event->payload !== $payload
        ) {
            throw new DomainException('Realtime outbox source reference conflicts with a different event.');
        }

        return $event;
    }
}
