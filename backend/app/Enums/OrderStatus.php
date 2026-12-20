<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Placed = 'placed';
    case Preparing = 'preparing';
    case Ready = 'ready';
    case Served = 'served';
    case Cancelled = 'cancelled';
}
