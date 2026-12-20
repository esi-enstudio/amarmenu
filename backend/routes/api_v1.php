<?php

use App\Http\Controllers\Api\V1\Auth\ForgotPasswordController;
use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\LogoutController;
use App\Http\Controllers\Api\V1\Auth\MeController;
use App\Http\Controllers\Api\V1\Auth\RefreshController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Auth\ResetPasswordController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\Platform\RestaurantAdminController;
use App\Http\Controllers\Api\V1\RestaurantController;
use Illuminate\Support\Facades\Route;

Route::get('/health', [HealthController::class, 'show']);

Route::prefix('auth')->group(function () {
    Route::post('/register', RegisterController::class);
    Route::post('/login', LoginController::class);
    Route::post('/forgot-password', ForgotPasswordController::class);
    Route::post('/reset-password', ResetPasswordController::class);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', LogoutController::class);
        Route::get('/me', MeController::class);
        Route::post('/refresh', RefreshController::class);
    });
});

Route::get('/restaurants/{slug}', [RestaurantController::class, 'show'])->where('slug', '[A-Za-z0-9\-]+');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/restaurants', [RestaurantController::class, 'index']);
    Route::post('/restaurants', [RestaurantController::class, 'store']);
    Route::patch('/restaurants/{restaurant}', [RestaurantController::class, 'update']);

    Route::prefix('platform')->group(function () {
        Route::post('/restaurants/{restaurant}/approve', [RestaurantAdminController::class, 'approve']);
        Route::post('/restaurants/{restaurant}/reject', [RestaurantAdminController::class, 'reject']);
        Route::post('/restaurants/{restaurant}/suspend', [RestaurantAdminController::class, 'suspend']);
    });
});
