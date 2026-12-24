<?php

namespace App\Support\Realtime;

use App\Enums\RealtimeEventType;
use App\Models\RealtimeOutboxEvent;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\Broadcaster;
use LogicException;

class RealtimeOutboxPublisher
{
    public function __construct(private readonly Broadcaster $broadcaster) {}

    public function publish(RealtimeOutboxEvent $event): void
    {
        $audiences = match ($event->event_type) {
            RealtimeEventType::OrderPlaced,
            RealtimeEventType::OrderConfirmed => ['orders', 'kitchen'],
            RealtimeEventType::OrderRejected => ['orders', 'kitchen'],
            RealtimeEventType::OrderCompleted => ['orders', 'serving', 'reports'],
            RealtimeEventType::KitchenTaskUpdated => ['kitchen'],
            RealtimeEventType::OrderItemServed => ['orders', 'serving'],
            RealtimeEventType::TableStatusUpdated => ['tables'],
            RealtimeEventType::TableBillCreated,
            RealtimeEventType::TableBillOrdersAdded,
            RealtimeEventType::BillPaymentRecorded,
            RealtimeEventType::BillPaymentAdjusted,
            RealtimeEventType::BillRefundUpdated => ['bills', 'reports'],
            RealtimeEventType::StaffAccessRevoked => throw new LogicException(
                'Control-only outbox events must not be broadcast.',
            ),
        };

        $channels = array_map(
            static fn (string $audience): string => (new PrivateChannel(
                "restaurants.{$event->restaurant_id}.{$audience}",
            ))->name,
            $audiences,
        );

        $this->broadcaster->broadcast($channels, 'realtime.hint', [
            'event_id' => $event->id,
            'schema_version' => $event->schema_version,
        ]);
    }
}
