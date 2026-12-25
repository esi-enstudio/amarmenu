<?php

use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Models\User;
use App\Support\Permissions\Permission;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Str;

Broadcast::resolveAuthenticatedUserUsing(static function (Request $request): ?array {
    $user = $request->user();
    if (
        ! config('realtime.enabled', false)
        || ! $user instanceof User
        || $user->status !== 'active'
        || ! $user->memberships()
            ->where('status', 'active')
            ->whereHas('restaurant', fn ($query) => $query->where('status', '!=', RestaurantStatus::Suspended->value))
            ->exists()
    ) {
        return null;
    }

    return ['id' => $user->getAuthIdentifier()];
});

$audiences = [
    'orders' => Permission::ORDERS_VIEW,
    'kitchen' => Permission::ORDERS_VIEW_KITCHEN,
    'serving' => Permission::ORDERS_SERVE,
    'bills' => Permission::BILLS_VIEW,
    'tables' => Permission::TABLES_VIEW,
    'reports' => Permission::REPORTS_VIEW,
];

foreach ($audiences as $audience => $permission) {
    Broadcast::channel("restaurants.{restaurantId}.{$audience}", static function (
        User $user,
        string $restaurantId,
    ) use ($permission): bool {
        if (! config('realtime.enabled', false) || $user->status !== 'active') {
            return false;
        }

        if (! Str::isUuid($restaurantId)) {
            return false;
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if ($restaurant === null || $restaurant->status === RestaurantStatus::Suspended) {
            return false;
        }

        $membership = $user->activeMembershipFor($restaurant);

        return $membership !== null
            && in_array($permission, Permission::forRole($membership->role), true);
    });
}
