<?php

namespace App\Support;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use Illuminate\Http\Exceptions\HttpResponseException;

class SubscriptionLimitService
{
    public function ensureCanCreateProduct(Restaurant $restaurant): void
    {
        $restaurant = $this->lockedRestaurant($restaurant);
        $limit = $restaurant->subscriptionPlan?->max_products;
        if ($limit === null) {
            return;
        }

        $count = MenuProduct::query()
            ->where('restaurant_id', $restaurant->id)
            ->count();
        $this->ensureBelowLimit(
            $limit,
            $count,
            'name',
            'Your current plan does not allow another product.',
        );
    }

    public function ensureCanCreateTable(Restaurant $restaurant): void
    {
        $restaurant = $this->lockedRestaurant($restaurant);
        $limit = $restaurant->subscriptionPlan?->max_tables;
        if ($limit === null) {
            return;
        }

        $count = RestaurantTable::query()
            ->where('restaurant_id', $restaurant->id)
            ->count();
        $this->ensureBelowLimit(
            $limit,
            $count,
            'name',
            'Your current plan does not allow another table.',
        );
    }

    public function ensureCanCreateStaff(Restaurant $restaurant): void
    {
        $restaurant = $this->lockedRestaurant($restaurant);
        $limit = $restaurant->subscriptionPlan?->max_staff;
        if ($limit === null) {
            return;
        }

        $count = RestaurantMember::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('role', '!=', MemberRole::Owner->value)
            ->where('status', MemberStatus::Active->value)
            ->count();
        $this->ensureBelowLimit(
            $limit,
            $count,
            'email',
            'Your current plan does not allow another staff member.',
        );
    }

    public function ensureCanActivateStaff(Restaurant $restaurant): void
    {
        $this->ensureCanCreateStaff($restaurant);
    }

    private function lockedRestaurant(Restaurant $restaurant): Restaurant
    {
        return Restaurant::query()
            ->with('subscriptionPlan')
            ->whereKey($restaurant->id)
            ->lockForUpdate()
            ->firstOrFail();
    }

    private function ensureBelowLimit(int $limit, int $count, string $field, string $message): void
    {
        if ($count < $limit) {
            return;
        }

        throw new HttpResponseException(
            ApiResponse::error('subscription_limit_exceeded', $message, 422, $field)
        );
    }
}
