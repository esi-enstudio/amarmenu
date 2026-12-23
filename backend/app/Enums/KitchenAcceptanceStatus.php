<?php

namespace App\Enums;

enum KitchenAcceptanceStatus: string
{
    case Waiting = 'waiting';
    case Accepted = 'accepted';
}
