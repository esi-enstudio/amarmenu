<?php

namespace App\Notifications;

use App\Models\Restaurant;
use App\Models\SubscriptionPayment;
use App\Models\User;
use Illuminate\Notifications\Notification;

class SubscriptionPaymentSubmitted extends Notification
{
    public function __construct(
        private readonly Restaurant $restaurant,
        private readonly SubscriptionPayment $payment,
        private readonly User $submitter,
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
            'type' => 'subscription_payment.submitted',
            'payment_id' => $this->payment->id,
            'restaurant_id' => $this->restaurant->id,
            'restaurant_name' => $this->restaurant->name,
            'restaurant_slug' => $this->restaurant->slug,
            'plan_name' => $this->payment->plan?->name,
            'amount' => (string) $this->payment->amount,
            'currency' => $this->payment->currency,
            'method' => $this->payment->method,
            'transaction_id' => $this->payment->transaction_id,
            'sender_reference' => $this->payment->sender_reference,
            'owner_name' => $this->submitter->name,
            'owner_email' => $this->submitter->email,
            'owner_phone' => $this->submitter->phone,
            'submitted_at' => $this->payment->created_at?->toIso8601String() ?? now()->toIso8601String(),
        ];
    }
}
