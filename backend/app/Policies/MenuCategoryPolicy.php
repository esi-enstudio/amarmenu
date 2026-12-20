<?php

namespace App\Policies;

use App\Models\MenuCategory;
use App\Models\Restaurant;
use App\Models\User;
use App\Support\Permissions\Permission;

class MenuCategoryPolicy
{
    public function viewAny(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::MENU_MANAGE);
    }

    public function create(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::MENU_MANAGE);
    }

    public function update(User $user, MenuCategory $category): bool
    {
        return $user->hasRestaurantPermission($category->restaurant, Permission::MENU_MANAGE);
    }

    public function delete(User $user, MenuCategory $category): bool
    {
        return $user->hasRestaurantPermission($category->restaurant, Permission::MENU_MANAGE);
    }
}
