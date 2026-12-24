<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('realtime:outbox:dispatch')->everyTenSeconds();
Schedule::command('realtime:outbox:prune')->dailyAt('02:00');
Schedule::command('subscription:send-renewal-reminders')->dailyAt('08:00');
