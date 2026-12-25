<?php

namespace App\Http\Middleware;

use App\Enums\MemberRole;
use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveRestaurant
{
    public function __construct(private TenantContext $tenantContext) {}

    public function handle(Request $request, Closure $next): Response
    {
        $this->tenantContext->set(null);
        $restaurant = $request->route('restaurant');

        if (! $restaurant instanceof Restaurant) {
            return ApiResponse::error('not_found', 'Restaurant not found.', 404);
        }

        $headerRestaurantId = $request->header('X-Restaurant-Id');
        if (is_string($headerRestaurantId) && $headerRestaurantId !== '' && $headerRestaurantId !== $restaurant->id) {
            return ApiResponse::error('forbidden', 'Restaurant context mismatch.', 403);
        }

        $user = $request->user();
        if (! $user) {
            return ApiResponse::error('unauthenticated', 'Unauthenticated.', 401);
        }

        $membership = $user->activeMembershipFor($restaurant);
        $isSuperAdmin = (bool) $user->is_super_admin;

        if (! $membership && ! $isSuperAdmin) {
            if (in_array($request->method(), ['PATCH', 'DELETE'], true) && $request->route('table')) {
                return ApiResponse::error('not_found', 'Resource not found.', 404);
            }

            return ApiResponse::error('forbidden', 'This action is unauthorized.', 403);
        }

        if (! $isSuperAdmin && $this->statusValue($restaurant->status) === RestaurantStatus::Suspended->value) {
            $isOwner = $membership !== null
                && $this->roleValue($membership->role) === MemberRole::Owner->value;
            $billingOrNotifications = $request->is(
                "api/v1/restaurants/{$restaurant->id}/subscription",
                "api/v1/restaurants/{$restaurant->id}/subscription/*",
                "api/v1/restaurants/{$restaurant->id}/notifications",
                "api/v1/restaurants/{$restaurant->id}/notifications/*",
            );

            if (! $isOwner || ! $billingOrNotifications || ! in_array($request->method(), ['GET', 'POST'], true)) {
                return ApiResponse::error('restaurant_suspended', 'This restaurant is suspended.', 403);
            }
        }

        $this->tenantContext->set($restaurant->id);
        $request->attributes->set('currentRestaurant', $restaurant);
        $request->attributes->set('currentMembership', $membership);

        try {
            return $next($request);
        } finally {
            $this->tenantContext->set(null);
        }
    }

    private function statusValue(RestaurantStatus|string $status): string
    {
        return $status instanceof RestaurantStatus ? $status->value : $status;
    }

    private function roleValue(MemberRole|string $role): string
    {
        return $role instanceof MemberRole ? $role->value : $role;
    }
}
