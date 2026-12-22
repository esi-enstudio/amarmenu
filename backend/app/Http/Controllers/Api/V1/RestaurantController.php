<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateRestaurantRequest;
use App\Http\Resources\RestaurantResource;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RestaurantController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Restaurant::class);

        $paginator = Restaurant::query()->with('subscriptionPlan')->latest()->paginate(20);

        return ApiResponse::success(RestaurantResource::collection($paginator)->resolve(), [
            'current_page' => $paginator->currentPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'alpha_dash', 'unique:restaurants,slug'],
            'description' => ['nullable', 'string'],
        ]);

        $user = $request->user();
        $restaurant = DB::transaction(function () use ($data, $user) {
            $slug = Restaurant::generateUniqueSlug($data['name'], $data['slug'] ?? null);

            $settings = PlatformSetting::current();
            $autoApprove = (bool) config('amarmenu.restaurant_auto_approve', false) || ! $settings->require_manual_approval;
            $restaurant = Restaurant::create([
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'status' => $autoApprove ? RestaurantStatus::Active : RestaurantStatus::Pending,
                'timezone' => $settings->default_timezone ?: 'Asia/Dhaka',
                'currency' => $settings->default_currency ?: 'BDT',
                'subscription_plan_id' => SubscriptionPlan::resolveDefaultPlanId($settings->default_subscription_plan_id),
                'approved_at' => $autoApprove ? now() : null,
            ]);

            RestaurantMember::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $user->id,
                'role' => MemberRole::Owner,
                'status' => MemberStatus::Active,
            ]);

            return $restaurant;
        });

        return ApiResponse::success(new RestaurantResource($restaurant), null, 201);
    }

    public function show(string $slug): JsonResponse
    {
        $restaurantId = CacheVersion::remember(
            'restaurant-slugs',
            $slug,
            static fn (): ?string => Restaurant::query()->where('slug', $slug)->value('id'),
        );

        if (! is_string($restaurantId) || $restaurantId === '') {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        $payload = CacheVersion::remember(
            "restaurant:{$restaurantId}:content",
            'profile',
            static function () use ($restaurantId): ?array {
                $restaurant = Restaurant::query()->find($restaurantId);

                return $restaurant ? (new RestaurantResource($restaurant))->resolve() : null;
            },
        );

        if (! is_array($payload)) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        return ApiResponse::success($payload);
    }

    public function update(UpdateRestaurantRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('update', $restaurant);
        $restaurant->fill($request->validated());
        $restaurant->save();

        return ApiResponse::success(new RestaurantResource($restaurant));
    }
}
