<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\Restaurant;
use App\Models\User;
use App\Support\Permissions\Permission;

class OrderPolicy
{
    public function viewAny(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::ORDERS_MANAGE)
            || $user->hasRestaurantPermission($restaurant, Permission::ORDERS_VIEW)
            || $user->hasRestaurantPermission($restaurant, Permission::ORDERS_VIEW_KITCHEN);
    }

    public function view(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_MANAGE)
            || $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_VIEW)
            || $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_VIEW_KITCHEN);
    }

    public function viewReceipt(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::BILLS_VIEW);
    }

    public function update(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_MANAGE);
    }

    public function confirm(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_CONFIRM);
    }

    public function acceptKitchen(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_KITCHEN_PROCESS);
    }

    public function updateKitchenTask(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_KITCHEN_PROCESS);
    }

    public function serve(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_SERVE);
    }

    public function reject(User $user, Order $order): bool
    {
        return $user->hasRestaurantPermission($order->restaurant, Permission::ORDERS_REJECT);
    }
}
