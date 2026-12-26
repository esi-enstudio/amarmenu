<?php

namespace App\Enums;

enum KitchenTaskStatus: string
{
    case Pending = 'pending';
    case Preparing = 'preparing';
    case Ready = 'ready';
    case Cancelled = 'cancelled';

    public function canTransitionTo(self $next): bool
    {
        return match ($this) {
            self::Pending => $next === self::Preparing,
            self::Preparing => $next === self::Ready,
            self::Ready, self::Cancelled => false,
        };
    }
}
