<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\RestaurantResource;
use App\Http\Resources\UserResource;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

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

            $slug = $data['restaurant_slug'] ?? Str::slug($data['restaurant_name']);
            $baseSlug = $slug !== '' ? $slug : Str::slug($data['restaurant_name']).'-'.Str::lower(Str::random(4));
            $slug = $baseSlug;
            $counter = 2;
            while (Restaurant::withTrashed()->where('slug', $slug)->exists()) {
                $slug = $baseSlug.'-'.$counter;
                $counter++;
            }

            $autoApprove = (bool) config('amarmenu.restaurant_auto_approve', false);
            $restaurant = Restaurant::create([
                'name' => $data['restaurant_name'],
                'slug' => $slug,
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
