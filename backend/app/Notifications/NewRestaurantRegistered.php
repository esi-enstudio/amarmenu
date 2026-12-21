<?php

namespace App\Notifications;

use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Notifications\Notification;

class NewRestaurantRegistered extends Notification
{
    public function __construct(
        private readonly Restaurant $restaurant,
        private readonly User $owner,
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
        $status = $this->restaurant->status;

        return [
            'type' => 'restaurant.registered',
            'restaurant_id' => $this->restaurant->id,
            'restaurant_name' => $this->restaurant->name,
            'restaurant_slug' => $this->restaurant->slug,
            'restaurant_status' => is_object($status) && property_exists($status, 'value') ? $status->value : (string) $status,
            'owner_name' => $this->owner->name,
            'owner_email' => $this->owner->email,
            'owner_phone' => $this->owner->phone,
            'registered_at' => $this->restaurant->created_at?->toIso8601String() ?? now()->toIso8601String(),
        ];
    }
}
