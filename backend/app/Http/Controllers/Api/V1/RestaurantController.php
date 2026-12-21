<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateRestaurantRequest;
use App\Http\Resources\RestaurantResource;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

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
            $slug = $data['slug'] ?? Str::slug($data['name']);
            $base = $slug !== '' ? $slug : Str::slug($data['name']).'-'.Str::lower(Str::random(4));
            $slug = $base;
            $i = 2;
            while (Restaurant::withTrashed()->where('slug', $slug)->exists()) {
                $slug = $base.'-'.$i;
                $i++;
            }

            $autoApprove = (bool) config('amarmenu.restaurant_auto_approve', false);
            $restaurant = Restaurant::create([
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'status' => $autoApprove ? RestaurantStatus::Active : RestaurantStatus::Pending,
                'timezone' => 'Asia/Dhaka',
                'currency' => 'BDT',
                'subscription_plan_id' => SubscriptionPlan::defaultActivePlanId(),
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
        $restaurant = Restaurant::query()->where('slug', $slug)->first();
        if (! $restaurant) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        return ApiResponse::success(new RestaurantResource($restaurant));
    }

    public function update(UpdateRestaurantRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('update', $restaurant);
        $restaurant->fill($request->validated());
        $restaurant->save();

        return ApiResponse::success(new RestaurantResource($restaurant));
    }
}
