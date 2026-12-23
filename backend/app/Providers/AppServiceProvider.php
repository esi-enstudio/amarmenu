<?php

namespace App\Providers;

use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Policies\OrderPolicy;
use App\Policies\RestaurantMemberPolicy;
use App\Policies\RestaurantPolicy;
use App\Support\TenantContext;
use Illuminate\Auth\Notifications\ResetPassword;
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
        ResetPassword::createUrlUsing(function (User $user, string $token): string {
            return rtrim((string) config('app.frontend_url'), '/').'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]);
        });

        Gate::policy(Order::class, OrderPolicy::class);
        Gate::policy(Restaurant::class, RestaurantPolicy::class);
        Gate::policy(RestaurantMember::class, RestaurantMemberPolicy::class);
    }
}
