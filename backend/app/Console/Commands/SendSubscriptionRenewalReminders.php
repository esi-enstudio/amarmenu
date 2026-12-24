<?php

namespace App\Console\Commands;

use App\Models\Restaurant;
use App\Models\User;
use App\Notifications\SubscriptionRenewalReminder;
use Illuminate\Console\Command;

class SendSubscriptionRenewalReminders extends Command
{
    protected $signature = 'subscription:send-renewal-reminders';

    protected $description = 'Send deduplicated database reminders for upcoming subscription expiries.';

    /**
     * @var array<int, int>
     */
    private const REMINDER_DAYS = [30, 7, 1, 0];

    public function handle(): int
    {
        $today = now()->startOfDay();
        $sent = 0;

        Restaurant::query()
            ->whereNotNull('subscription_expires_at')
            ->with(['subscriptionPlan', 'activeOwners.user'])
            ->whereHas('activeOwners')
            ->chunkById(100, function ($restaurants) use ($today, &$sent): void {
                foreach ($restaurants as $restaurant) {
                    $expiresAt = $restaurant->subscription_expires_at;
                    if (! $expiresAt) {
                        continue;
                    }

                    $daysRemaining = (int) $today->diffInDays($expiresAt->copy()->startOfDay(), false);
                    if ($daysRemaining < 0 || ! in_array($daysRemaining, self::REMINDER_DAYS, true)) {
                        continue;
                    }

                    $reminderKey = $restaurant->id.':'.$expiresAt->format('Y-m-d').':'.$daysRemaining;

                    foreach ($restaurant->activeOwners as $membership) {
                        $owner = $membership->user;
                        if (! $owner instanceof User) {
                            continue;
                        }

                        $alreadySent = $owner->notifications()
                            ->where('data->reminder_key', $reminderKey)
                            ->exists();
                        if ($alreadySent) {
                            continue;
                        }

                        $owner->notify(new SubscriptionRenewalReminder(
                            $restaurant,
                            $daysRemaining,
                            $reminderKey,
                        ));
                        $sent++;
                    }
                }
            });

        $this->info("Sent {$sent} subscription renewal reminder(s).");

        return self::SUCCESS;
    }
}
