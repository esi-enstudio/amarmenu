<?php

namespace App\Support;

use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPayment;
use App\Notifications\SubscriptionPaymentActivity;

class SubscriptionPaymentNotifier
{
    public function submitted(Restaurant $restaurant, SubscriptionPayment $payment): void
    {
        $this->notifyOwners($restaurant, $payment, 'subscription_payment.submitted');
    }

    public function verified(Restaurant $restaurant, SubscriptionPayment $payment): void
    {
        $this->notifyOwners($restaurant, $payment, 'subscription_payment.verified');
    }

    public function rejected(Restaurant $restaurant, SubscriptionPayment $payment): void
    {
        $this->notifyOwners($restaurant, $payment, 'subscription_payment.rejected');
    }

    private function notifyOwners(Restaurant $restaurant, SubscriptionPayment $payment, string $type): void
    {
        $restaurant->activeOwners()
            ->with('user')
            ->get()
            ->each(function (RestaurantMember $membership) use ($restaurant, $payment, $type): void {
                $membership->user?->notify(new SubscriptionPaymentActivity($type, $restaurant, $payment));
            });
    }
}
