<?php

namespace App\Notifications;

use App\Models\Order;
use App\Models\Restaurant;
use Illuminate\Notifications\Notification;

class OrderPlaced extends Notification
{
    public function __construct(
        private readonly Restaurant $restaurant,
        private readonly Order $order,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $itemsCount = $this->order->relationLoaded('items')
            ? (int) $this->order->items->sum('quantity')
            : (int) $this->order->items()->sum('quantity');

        return [
            'type' => 'order.placed',
            'restaurant_id' => $this->restaurant->id,
            'restaurant_name' => $this->restaurant->name,
            'order_id' => $this->order->id,
            'order_number' => $this->order->order_number,
            'fulfillment_type' => $this->order->fulfillment_type->value,
            'table_name' => $this->order->table?->name,
            'customer_name' => $this->order->customer_name,
            'items_count' => $itemsCount,
            'total' => (string) $this->order->total,
            'currency' => $this->order->currency,
            'status' => $this->order->status->value,
            'placed_at' => $this->order->placed_at?->toIso8601String(),
        ];
    }
}
