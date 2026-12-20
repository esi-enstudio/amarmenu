<?php

namespace App\Support;

use App\Models\Order;
use Illuminate\Support\Str;

class OrderNumber
{
    public static function generate(): string
    {
        do {
            $number = 'AM-'.now()->format('ymd').'-'.Str::upper(Str::random(6));
        } while (Order::query()->withoutGlobalScope('restaurant')->where('order_number', $number)->exists());

        return $number;
    }
}
