<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Enums\RestaurantStatus;
use App\Enums\SubscriptionPaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RestaurantResource;
use App\Models\Restaurant;
use App\Models\SubscriptionPayment;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlatformOverviewController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $restaurantCounts = array_fill_keys(array_column(RestaurantStatus::cases(), 'value'), 0);
        $groupedRestaurants = Restaurant::query()
            ->select('status')
            ->selectRaw('COUNT(*) as aggregate')
            ->groupBy('status')
            ->toBase()
            ->get();
        foreach ($groupedRestaurants as $grouped) {
            $status = (string) $grouped->status;
            if (array_key_exists($status, $restaurantCounts)) {
                $restaurantCounts[$status] = (int) $grouped->aggregate;
            }
        }

        $recentRestaurants = Restaurant::query()
            ->with('subscriptionPlan')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get();

        return ApiResponse::success([
            'total_restaurants' => array_sum($restaurantCounts),
            'restaurant_counts' => $restaurantCounts,
            'pending_payments' => SubscriptionPayment::query()
                ->where('status', SubscriptionPaymentStatus::Pending->value)
                ->count(),
            'active_plans' => SubscriptionPlan::query()->where('is_active', true)->count(),
            'total_users' => User::query()->count(),
            'recent_restaurants' => RestaurantResource::collection($recentRestaurants)->resolve($request),
        ]);
    }
}
