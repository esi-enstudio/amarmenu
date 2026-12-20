<?php

namespace App\Providers;

use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Policies\RestaurantMemberPolicy;
use App\Policies\RestaurantPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(\App\Support\TenantContext::class);
    }

    public function boot(): void
    {
        Gate::policy(Restaurant::class, RestaurantPolicy::class);
        Gate::policy(RestaurantMember::class, RestaurantMemberPolicy::class);
    }
}
