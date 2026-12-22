<?php

namespace App\Notifications;

use App\Models\Restaurant;
use App\Models\SubscriptionPayment;
use Illuminate\Notifications\Notification;

class SubscriptionPaymentActivity extends Notification
{
    public function __construct(
        private readonly string $type,
        private readonly Restaurant $restaurant,
        private readonly SubscriptionPayment $payment,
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
        return [
            'type' => $this->type,
            'restaurant_id' => $this->restaurant->id,
            'restaurant_name' => $this->restaurant->name,
            'payment_id' => $this->payment->id,
            'plan_name' => $this->payment->plan?->name,
            'amount' => (string) $this->payment->amount,
            'currency' => $this->payment->currency,
            'method' => $this->payment->method,
            'transaction_id' => $this->payment->transaction_id,
            'review_notes' => $this->payment->review_notes,
            'rejection_reason' => $this->payment->rejection_reason,
            'subscription_expires_at' => $this->restaurant->subscription_expires_at?->toIso8601String(),
            'submitted_at' => $this->payment->created_at?->toIso8601String(),
            'reviewed_at' => $this->payment->reviewed_at?->toIso8601String(),
        ];
    }
}
