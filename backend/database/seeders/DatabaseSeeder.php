<?php

namespace Database\Seeders;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(SubscriptionPlanSeeder::class);

        $freePlanId = SubscriptionPlan::query()->where('slug', 'free')->value('id');

        $admin = User::query()->firstOrCreate(
            ['email' => env('SEED_ADMIN_EMAIL', 'admin@amarmenu.test')],
            [
                'name' => 'Platform Admin',
                'password' => Hash::make(env('SEED_ADMIN_PASSWORD', 'ChangeMe123!')),
                'is_super_admin' => true,
                'status' => 'active',
                'email_verified_at' => now(),
            ]
        );

        $owner = User::query()->firstOrCreate(
            ['email' => 'owner@demo.test'],
            [
                'name' => 'Demo Owner',
                'password' => Hash::make('ChangeMe123!'),
                'is_super_admin' => false,
                'status' => 'active',
                'email_verified_at' => now(),
            ]
        );

        $restaurant = Restaurant::query()->firstOrCreate(
            ['slug' => 'demo-restaurant'],
            [
                'name' => 'Demo Restaurant',
                'description' => 'Demo restaurant for local development.',
                'status' => RestaurantStatus::Active,
                'timezone' => 'Asia/Dhaka',
                'currency' => 'BDT',
                'subscription_plan_id' => $freePlanId,
                'approved_at' => now(),
            ]
        );

        if ($restaurant->subscription_plan_id === null && $freePlanId !== null) {
            $restaurant->subscription_plan_id = $freePlanId;
            $restaurant->save();
        }

        RestaurantMember::query()->firstOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'user_id' => $owner->id,
            ],
            [
                'role' => MemberRole::Owner,
                'status' => MemberStatus::Active,
            ]
        );

        // keep admin referenced to avoid unused warning in some setups
        $admin->wasRecentlyCreated;
    }
}
