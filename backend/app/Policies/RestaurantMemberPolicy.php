<?php

namespace App\Policies;

use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Support\Permissions\Permission;

class RestaurantMemberPolicy
{
    public function viewAny(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MEMBERS_VIEW)
            || $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MANAGE);
    }

    public function create(User $user, Restaurant $restaurant): bool
    {
        return $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MEMBERS_MANAGE);
    }

    public function update(User $user, RestaurantMember $member): bool
    {
        return $user->hasRestaurantPermission($member->restaurant, Permission::RESTAURANT_MEMBERS_MANAGE);
    }

    public function delete(User $user, RestaurantMember $member): bool
    {
        return $user->hasRestaurantPermission($member->restaurant, Permission::RESTAURANT_MEMBERS_MANAGE);
    }
}
