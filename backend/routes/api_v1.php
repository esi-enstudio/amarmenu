<?php

use App\Http\Controllers\Api\V1\Auth\AcceptInvitationController;
use App\Http\Controllers\Api\V1\Auth\ForgotPasswordController;
use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\LogoutController;
use App\Http\Controllers\Api\V1\Auth\MeController;
use App\Http\Controllers\Api\V1\Auth\ProfileController;
use App\Http\Controllers\Api\V1\Auth\RefreshController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Auth\ResetPasswordController;
use App\Http\Controllers\Api\V1\CounterPaymentController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\MenuCategoryController;
use App\Http\Controllers\Api\V1\MenuProductController;
use App\Http\Controllers\Api\V1\Platform\AuditLogController;
use App\Http\Controllers\Api\V1\Platform\PlatformNotificationController;
use App\Http\Controllers\Api\V1\Platform\PlatformOverviewController;
use App\Http\Controllers\Api\V1\Platform\PlatformSettingController;
use App\Http\Controllers\Api\V1\Platform\RestaurantAdminController;
use App\Http\Controllers\Api\V1\Platform\SubscriptionPaymentAdminController;
use App\Http\Controllers\Api\V1\Platform\SubscriptionPlanController;
use App\Http\Controllers\Api\V1\Platform\UserAdminController;
use App\Http\Controllers\Api\V1\PublicAccountAvailabilityController;
use App\Http\Controllers\Api\V1\PublicCartController;
use App\Http\Controllers\Api\V1\PublicMenuController;
use App\Http\Controllers\Api\V1\PublicMenuProductReviewController;
use App\Http\Controllers\Api\V1\PublicOrderController;
use App\Http\Controllers\Api\V1\PublicPlatformSettingController;
use App\Http\Controllers\Api\V1\PublicRestaurantSlugController;
use App\Http\Controllers\Api\V1\PublicTableController;
use App\Http\Controllers\Api\V1\QrCodeController;
use App\Http\Controllers\Api\V1\RestaurantController;
use App\Http\Controllers\Api\V1\RestaurantMemberController;
use App\Http\Controllers\Api\V1\RestaurantNotificationController;
use App\Http\Controllers\Api\V1\RestaurantSubscriptionController;
use App\Http\Controllers\Api\V1\RestaurantTableController;
use App\Http\Controllers\Api\V1\StaffOrderController;
use App\Http\Controllers\Api\V1\TableBillController;
use App\Http\Controllers\FinancialReportController;
use App\Http\Controllers\OrderReceiptController;
use App\Http\Middleware\SetPublicReceiptSecurityHeaders;
use Illuminate\Support\Facades\Route;

Route::get('/health', [HealthController::class, 'show']);

Route::prefix('auth')->group(function () {
    Route::post('/register', RegisterController::class)->middleware('throttle:10,60');
    Route::post('/login', LoginController::class);
    Route::post('/forgot-password', ForgotPasswordController::class)->middleware('throttle:5,1');
    Route::post('/reset-password', ResetPasswordController::class)->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', LogoutController::class)->middleware('throttle:60,1');
        Route::get('/me', MeController::class)->middleware('throttle:60,1');
        Route::patch('/profile', [ProfileController::class, 'update'])->middleware('throttle:30,1');
        Route::post('/refresh', RefreshController::class)->middleware('throttle:30,1');
        Route::post('/invitations/accept', AcceptInvitationController::class)->middleware('throttle:30,1');
    });
});

Route::get('/public/restaurant-slug', PublicRestaurantSlugController::class)->middleware('throttle:60,1');
Route::get('/public/account-availability', PublicAccountAvailabilityController::class)->middleware('throttle:10,1');
Route::get('/public/platform-settings', [PublicPlatformSettingController::class, 'show'])->middleware('throttle:60,1');
Route::get('/restaurants/{slug}', [RestaurantController::class, 'show'])->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::get('/restaurants/{slug}/menu', [PublicMenuController::class, 'show'])->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::get('/public/restaurants/{slug}/menu-products/{product}/reviews', [PublicMenuProductReviewController::class, 'index'])
    ->middleware('throttle:120,1')
    ->where('slug', '[A-Za-z0-9\-]+');
Route::post('/public/restaurants/{slug}/menu-products/{product}/reviews', [PublicMenuProductReviewController::class, 'store'])
    ->middleware('throttle:10,1')
    ->where('slug', '[A-Za-z0-9\-]+');
Route::get('/public/restaurants/{slug}/cart', [PublicCartController::class, 'show'])
    ->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::post('/public/restaurants/{slug}/cart', [PublicCartController::class, 'store'])
    ->middleware('throttle:30,1')->where('slug', '[A-Za-z0-9\-]+');
Route::delete('/public/restaurants/{slug}/cart', [PublicCartController::class, 'destroy'])
    ->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::post('/public/restaurants/{slug}/cart/items', [PublicCartController::class, 'storeItem'])
    ->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::patch('/public/restaurants/{slug}/cart/items/{product}', [PublicCartController::class, 'updateItem'])
    ->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::delete('/public/restaurants/{slug}/cart/items/{product}', [PublicCartController::class, 'destroyItem'])
    ->middleware('throttle:120,1')->where('slug', '[A-Za-z0-9\-]+');
Route::post('/public/restaurants/{slug}/orders', [PublicOrderController::class, 'store'])
    ->middleware('throttle:10,1')
    ->where('slug', '[A-Za-z0-9\-]+');
Route::get('/public/orders/{order_number}', [PublicOrderController::class, 'show'])->middleware('throttle:120,1');
Route::get('/public/orders/{order_number}/receipt', [OrderReceiptController::class, 'publicShow'])
    ->middleware(['throttle:120,1', SetPublicReceiptSecurityHeaders::class]);
Route::get('/public/tables/{code}', [PublicTableController::class, 'show'])->middleware('throttle:120,1');
Route::get('/public/tables/{code}/qr', [QrCodeController::class, 'show'])->middleware('throttle:120,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/restaurants', [RestaurantController::class, 'index']);
    Route::post('/restaurants', [RestaurantController::class, 'store'])->middleware('throttle:20,60');

    Route::middleware('tenant')->group(function () {
        Route::patch('/restaurants/{restaurant}', [RestaurantController::class, 'update']);
        Route::get('/restaurants/{restaurant}/members', [RestaurantMemberController::class, 'index']);
        Route::get('/restaurants/{restaurant}/members/summary', [RestaurantMemberController::class, 'summary']);
        Route::post('/restaurants/{restaurant}/members', [RestaurantMemberController::class, 'store']);
        Route::patch('/restaurants/{restaurant}/members/{member}', [RestaurantMemberController::class, 'update']);
        Route::delete('/restaurants/{restaurant}/members/{member}', [RestaurantMemberController::class, 'destroy']);

        Route::get('/restaurants/{restaurant}/menu-categories', [MenuCategoryController::class, 'index']);
        Route::get('/restaurants/{restaurant}/menu-categories/summary', [MenuCategoryController::class, 'summary']);
        Route::post('/restaurants/{restaurant}/menu-categories', [MenuCategoryController::class, 'store']);
        Route::patch('/restaurants/{restaurant}/menu-categories/{category}', [MenuCategoryController::class, 'update']);
        Route::delete('/restaurants/{restaurant}/menu-categories/{category}', [MenuCategoryController::class, 'destroy']);

        Route::get('/restaurants/{restaurant}/menu-products', [MenuProductController::class, 'index']);
        Route::get('/restaurants/{restaurant}/menu-products/summary', [MenuProductController::class, 'summary']);
        Route::get('/restaurants/{restaurant}/menu-products/{product}', [MenuProductController::class, 'show']);
        Route::post('/restaurants/{restaurant}/menu-products', [MenuProductController::class, 'store']);
        Route::get('/restaurants/{restaurant}/menu-products/{product}/reviews', [MenuProductController::class, 'reviews']);
        Route::patch('/restaurants/{restaurant}/menu-products/{product}', [MenuProductController::class, 'update']);
        Route::delete('/restaurants/{restaurant}/menu-products/{product}', [MenuProductController::class, 'destroy']);

        Route::get('/restaurants/{restaurant}/tables', [RestaurantTableController::class, 'index']);
        Route::post('/restaurants/{restaurant}/tables', [RestaurantTableController::class, 'store']);
        Route::patch('/restaurants/{restaurant}/tables/{table}', [RestaurantTableController::class, 'update']);
        Route::patch('/restaurants/{restaurant}/tables/{table}/status', [RestaurantTableController::class, 'updateStatus']);
        Route::delete('/restaurants/{restaurant}/tables/{table}', [RestaurantTableController::class, 'destroy']);

        Route::get('/restaurants/{restaurant}/table-bills/eligible-orders', [TableBillController::class, 'eligibleOrders']);
        Route::get('/restaurants/{restaurant}/table-bills', [TableBillController::class, 'index']);
        Route::post('/restaurants/{restaurant}/table-bills', [TableBillController::class, 'store']);
        Route::get('/restaurants/{restaurant}/table-bills/{bill}', [TableBillController::class, 'show']);
        Route::get('/restaurants/{restaurant}/table-bills/{bill}/receipt', [OrderReceiptController::class, 'showBill']);
        Route::get('/restaurants/{restaurant}/table-bills/{bill}/orders', [TableBillController::class, 'orders']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/orders', [TableBillController::class, 'appendOrders']);
        Route::get('/restaurants/{restaurant}/table-bills/{bill}/payments', [CounterPaymentController::class, 'index']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/payments', [CounterPaymentController::class, 'store']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/payments/{payment}/adjustments', [CounterPaymentController::class, 'storeAdjustment']);
        Route::get('/restaurants/{restaurant}/table-bills/{bill}/refund-requests', [CounterPaymentController::class, 'refundRequests']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/refund-requests', [CounterPaymentController::class, 'storeRefundRequest']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/refund-requests/{refundRequest}/approve', [CounterPaymentController::class, 'approveRefund']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/refund-requests/{refundRequest}/reject', [CounterPaymentController::class, 'rejectRefund']);
        Route::post('/restaurants/{restaurant}/table-bills/{bill}/refund-requests/{refundRequest}/record', [CounterPaymentController::class, 'recordRefund']);

        Route::get('/restaurants/{restaurant}/orders', [StaffOrderController::class, 'index']);
        Route::get('/restaurants/{restaurant}/orders/overview', [StaffOrderController::class, 'overview']);
        Route::get('/restaurants/{restaurant}/orders/summary', [StaffOrderController::class, 'summary']);
        Route::get('/restaurants/{restaurant}/reports/financial-summary', [FinancialReportController::class, 'summary']);
        Route::get('/restaurants/{restaurant}/orders/{order}', [StaffOrderController::class, 'show']);
        Route::post('/restaurants/{restaurant}/orders/{order}/open', [StaffOrderController::class, 'open']);
        Route::get('/restaurants/{restaurant}/orders/{order}/receipt', [OrderReceiptController::class, 'show']);
        Route::post('/restaurants/{restaurant}/orders/{order}/confirm', [StaffOrderController::class, 'confirm']);
        Route::post('/restaurants/{restaurant}/orders/{order}/reject', [StaffOrderController::class, 'reject']);
        Route::post('/restaurants/{restaurant}/orders/{order}/kitchen/accept', [StaffOrderController::class, 'acceptKitchen']);
        Route::patch('/restaurants/{restaurant}/orders/{order}/kitchen-tasks/{task}/status', [StaffOrderController::class, 'updateKitchenTask']);
        Route::post('/restaurants/{restaurant}/orders/{order}/items/{item}/unavailable', [StaffOrderController::class, 'markItemUnavailable']);
        Route::post('/restaurants/{restaurant}/orders/{order}/items/{item}/servings', [StaffOrderController::class, 'serveItem']);
        Route::patch('/restaurants/{restaurant}/orders/{order}/status', [StaffOrderController::class, 'updateStatus']);

        Route::get('/restaurants/{restaurant}/subscription', [RestaurantSubscriptionController::class, 'show']);
        Route::get('/restaurants/{restaurant}/subscription/payments', [RestaurantSubscriptionController::class, 'payments']);
        Route::post('/restaurants/{restaurant}/subscription/payments', [RestaurantSubscriptionController::class, 'storePayment']);

        Route::get('/restaurants/{restaurant}/notifications', [RestaurantNotificationController::class, 'index']);
        Route::post('/restaurants/{restaurant}/notifications/read-all', [RestaurantNotificationController::class, 'markAllRead']);
        Route::post('/restaurants/{restaurant}/notifications/{notification}/read', [RestaurantNotificationController::class, 'markRead']);
    });

    Route::prefix('platform')->group(function () {
        Route::get('/overview', [PlatformOverviewController::class, 'show']);

        Route::post('/restaurants/{restaurant}/approve', [RestaurantAdminController::class, 'approve']);
        Route::post('/restaurants/{restaurant}/reject', [RestaurantAdminController::class, 'reject']);
        Route::post('/restaurants/{restaurant}/suspend', [RestaurantAdminController::class, 'suspend']);
        Route::delete('/restaurants/{restaurant}', [RestaurantAdminController::class, 'destroy']);

        Route::get('/plans', [SubscriptionPlanController::class, 'index']);
        Route::post('/plans', [SubscriptionPlanController::class, 'store']);
        Route::patch('/plans/{plan}', [SubscriptionPlanController::class, 'update']);
        Route::delete('/plans/{plan}', [SubscriptionPlanController::class, 'destroy']);

        Route::get('/settings', [PlatformSettingController::class, 'show']);
        Route::patch('/settings', [PlatformSettingController::class, 'update']);

        Route::get('/payments', [SubscriptionPaymentAdminController::class, 'index']);
        Route::post('/payments/{payment}/verify', [SubscriptionPaymentAdminController::class, 'verify']);
        Route::post('/payments/{payment}/reject', [SubscriptionPaymentAdminController::class, 'reject']);

        Route::get('/users', [UserAdminController::class, 'index']);
        Route::patch('/users/{user}', [UserAdminController::class, 'update']);

        Route::get('/audit-logs', [AuditLogController::class, 'index']);

        Route::get('/notifications', [PlatformNotificationController::class, 'index']);
        Route::post('/notifications/read-all', [PlatformNotificationController::class, 'markAllRead']);
        Route::post('/notifications/{notification}/read', [PlatformNotificationController::class, 'markRead']);
    });
});
