<?php

namespace App\Notifications;

use App\Models\Restaurant;
use Illuminate\Notifications\Notification;

class SubscriptionRenewalReminder extends Notification
{
    public function __construct(
        private readonly Restaurant $restaurant,
        private readonly int $daysRemaining,
        private readonly string $reminderKey,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $expiresAt = $this->restaurant->subscription_expires_at;

        return [
            'type' => 'subscription.renewal_reminder',
            'restaurant_id' => $this->restaurant->id,
            'restaurant_name' => $this->restaurant->name,
            'plan_name' => $this->restaurant->subscriptionPlan?->name,
            'subscription_expires_at' => $expiresAt?->toIso8601String(),
            'reminder_key' => $this->reminderKey,
            'days_remaining' => $this->daysRemaining,
        ];
    }
}
