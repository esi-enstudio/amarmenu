<?php

namespace App\Policies;

use App\Models\Restaurant;
use App\Models\User;
use App\Support\Permissions\Permission;

class RestaurantPolicy
{
    public function viewAny(User $user): bool
    {
        return (bool) $user->is_super_admin;
    }

    public function view(?User $user, Restaurant $restaurant): bool
    {
        return $user !== null
            && ($user->is_super_admin || $user->activeMembershipFor($restaurant) !== null);
    }

    public function create(User $user): bool
    {
        return $user !== null;
    }

    public function update(User $user, Restaurant $restaurant): bool
    {
        return $user->is_super_admin || $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MANAGE);
    }

    public function managePlatform(User $user): bool
    {
        return (bool) $user->is_super_admin;
    }
}
