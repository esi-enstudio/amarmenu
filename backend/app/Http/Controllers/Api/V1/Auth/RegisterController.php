<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\RestaurantResource;
use App\Http\Resources\UserResource;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Notifications\NewRestaurantRegistered;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class RegisterController extends Controller
{
    public function __invoke(RegisterRequest $request): JsonResponse
    {
        $data = $request->validated();

        $result = DB::transaction(function () use ($data) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'password' => $data['password'],
                'is_super_admin' => false,
                'status' => 'active',
            ]);

            $slug = Restaurant::generateUniqueSlug($data['restaurant_name'], $data['restaurant_slug'] ?? null);

            $settings = PlatformSetting::current();
            $autoApprove = (bool) config('amarmenu.restaurant_auto_approve', false) || ! $settings->require_manual_approval;
            $restaurant = Restaurant::create([
                'name' => $data['restaurant_name'],
                'slug' => $slug,
                'phone' => $data['phone'],
                'email' => $data['email'],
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

            User::query()
                ->where('is_super_admin', true)
                ->get()
                ->each(fn (User $admin) => $admin->notify(new NewRestaurantRegistered($restaurant, $user)));

            $token = $user->createToken('bff')->plainTextToken;

            return [$user, $restaurant, $token];
        });

        [$user, $restaurant, $token] = $result;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'restaurant' => new RestaurantResource($restaurant),
            'token' => $token,
        ], null, 201);
    }
}
