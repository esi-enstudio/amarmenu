<?php

namespace App\Enums;

enum FulfillmentType: string
{
    case DineIn = 'dine_in';
    case Takeaway = 'takeaway';
}
