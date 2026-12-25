<?php

namespace App\Notifications;

use App\Models\Restaurant;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RestaurantInvitation extends Notification
{
    public function __construct(
        private readonly Restaurant $restaurant,
        public readonly string $token,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = rtrim((string) config('app.frontend_url'), '/').'/accept-invitation?'.http_build_query([
            'token' => $this->token,
        ]);

        return (new MailMessage)
            ->subject('You are invited to join '.$this->restaurant->name.' on AmarMenu')
            ->line('You have been invited to join the team for '.$this->restaurant->name.' on AmarMenu.')
            ->action('Accept invitation', $url)
            ->line('This invitation expires in 7 days.');
    }
}
