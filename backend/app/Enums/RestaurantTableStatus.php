<?php

namespace App\Enums;

enum RestaurantTableStatus: string
{
    case Available = 'available';
    case Occupied = 'occupied';
    case BillRequested = 'bill_requested';
    case PaymentPending = 'payment_pending';
    case Cleaning = 'cleaning';

    public function canTransitionTo(self $next): bool
    {
        if ($this === $next) {
            return true;
        }

        return match ($this) {
            self::Available => in_array($next, [self::Occupied, self::Cleaning], true),
            self::Occupied => in_array($next, [self::BillRequested, self::PaymentPending, self::Cleaning], true),
            self::BillRequested => in_array($next, [self::Occupied, self::PaymentPending, self::Cleaning], true),
            self::PaymentPending => in_array($next, [self::Occupied, self::Cleaning], true),
            self::Cleaning => in_array($next, [self::Available, self::Occupied], true),
        };
    }
}
