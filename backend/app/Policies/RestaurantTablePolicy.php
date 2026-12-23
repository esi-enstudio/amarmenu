<?php

namespace App\Policies;

use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\User;
use App\Support\Permissions\Permission;

class RestaurantTablePolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::TABLES_MANAGE)
            || $user->hasRestaurantPermission($restaurant, Permission::TABLES_VIEW);
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::TABLES_MANAGE);
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, RestaurantTable $restaurantTable): bool
    {
        return $user->hasRestaurantPermission($restaurantTable->restaurant, Permission::TABLES_MANAGE);
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, RestaurantTable $restaurantTable): bool
    {
        return $user->hasRestaurantPermission($restaurantTable->restaurant, Permission::TABLES_MANAGE);
    }

    public function updateStatus(User $user, RestaurantTable $restaurantTable): bool
    {
        return $user->hasRestaurantPermission($restaurantTable->restaurant, Permission::TABLES_UPDATE_STATUS);
    }
}
