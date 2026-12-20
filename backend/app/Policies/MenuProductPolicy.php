<?php

namespace App\Policies;

use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\User;
use App\Support\Permissions\Permission;

class MenuProductPolicy
{
    public function viewAny(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::MENU_MANAGE);
    }

    public function create(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::MENU_MANAGE);
    }

    public function update(User $user, MenuProduct $product): bool
    {
        return $user->hasRestaurantPermission($product->restaurant, Permission::MENU_MANAGE);
    }

    public function delete(User $user, MenuProduct $product): bool
    {
        return $user->hasRestaurantPermission($product->restaurant, Permission::MENU_MANAGE);
    }
}
