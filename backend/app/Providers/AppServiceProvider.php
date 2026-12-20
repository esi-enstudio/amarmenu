<?php

namespace App\Providers;

use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Policies\OrderPolicy;
use App\Policies\RestaurantMemberPolicy;
use App\Policies\RestaurantPolicy;
use App\Support\TenantContext;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(TenantContext::class);
    }

    public function boot(): void
    {
        Gate::policy(Order::class, OrderPolicy::class);
        Gate::policy(Restaurant::class, RestaurantPolicy::class);
        Gate::policy(RestaurantMember::class, RestaurantMemberPolicy::class);
    }
}
