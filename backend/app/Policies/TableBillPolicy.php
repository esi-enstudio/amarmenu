<?php

namespace App\Policies;

use App\Models\Restaurant;
use App\Models\TableBill;
use App\Models\User;
use App\Support\Permissions\Permission;

class TableBillPolicy
{
    public function viewAny(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::BILLS_VIEW);
    }

    public function view(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_VIEW);
    }

    public function create(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::BILLS_MANAGE);
    }

    public function append(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_MANAGE);
    }

    public function record(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_PAYMENTS_RECORD);
    }

    public function requestRefund(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_REFUNDS_REQUEST);
    }

    public function recordRefund(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_REFUNDS_RECORD);
    }

    public function approveRefund(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_REFUNDS_APPROVE);
    }

    public function recordAdjustment(User $user, TableBill $bill): bool
    {
        return $user->hasRestaurantPermission($bill->restaurant, Permission::BILLS_ADJUSTMENTS_RECORD);
    }
}
