<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RestaurantResource;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\SubscriptionPayment;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class RestaurantAdminController extends Controller
{
    public function approve(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        return $this->transition($request, $restaurant, RestaurantStatus::Active, 'restaurant.approved');
    }

    public function reject(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        return $this->transition($request, $restaurant, RestaurantStatus::Rejected, 'restaurant.rejected');
    }

    public function suspend(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        return $this->transition($request, $restaurant, RestaurantStatus::Suspended, 'restaurant.suspended');
    }

    public function destroy(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $restaurantId = $restaurant->id;
        $name = $restaurant->name;
        $slug = $restaurant->slug;
        $logoPath = $restaurant->logo_path;
        $coverPath = $restaurant->cover_path;
        $memberUserIds = RestaurantMember::query()
            ->where('restaurant_id', $restaurantId)
            ->pluck('user_id')
            ->all();

        DB::transaction(function () use ($request, $restaurant, $restaurantId, $name, $slug, $memberUserIds): void {
            AuditLog::query()->where('restaurant_id', $restaurantId)->delete();
            CartItem::query()
                ->whereHas('cart', fn ($query) => $query->where('restaurant_id', $restaurantId))
                ->delete();
            Cart::query()->where('restaurant_id', $restaurantId)->delete();
            OrderItem::query()->where('restaurant_id', $restaurantId)->delete();
            Order::query()->where('restaurant_id', $restaurantId)->delete();
            RestaurantTable::query()->where('restaurant_id', $restaurantId)->delete();
            MenuProduct::query()->where('restaurant_id', $restaurantId)->delete();
            MenuCategory::query()->where('restaurant_id', $restaurantId)->delete();
            RestaurantMember::query()->where('restaurant_id', $restaurantId)->delete();
            SubscriptionPayment::query()->where('restaurant_id', $restaurantId)->delete();

            $restaurant->forceDelete();

            if ($memberUserIds !== []) {
                $orphanUsers = User::query()
                    ->whereIn('id', $memberUserIds)
                    ->where('is_super_admin', false)
                    ->whereDoesntHave('memberships')
                    ->get();

                foreach ($orphanUsers as $orphanUser) {
                    $orphanUser->tokens()->delete();
                    $orphanUser->notifications()->delete();
                    $orphanUser->delete();
                }
            }

            AuditLog::create([
                'restaurant_id' => null,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant.deleted',
                'entity_type' => Restaurant::class,
                'entity_id' => $restaurantId,
                'metadata' => ['name' => $name, 'slug' => $slug],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);
        });

        if ($logoPath !== null) {
            Storage::disk('public')->delete($logoPath);
        }
        if ($coverPath !== null) {
            Storage::disk('public')->delete($coverPath);
        }
        Storage::disk('public')->deleteDirectory("restaurants/{$restaurantId}");

        return ApiResponse::success(['deleted' => true]);
    }

    private function transition(Request $request, Restaurant $restaurant, RestaurantStatus $target, string $action): JsonResponse
    {
        $allowed = match ($target) {
            RestaurantStatus::Active => [RestaurantStatus::Pending, RestaurantStatus::Suspended],
            RestaurantStatus::Rejected => [RestaurantStatus::Pending],
            RestaurantStatus::Suspended => [RestaurantStatus::Active],
            RestaurantStatus::Pending => [],
        };

        $current = $restaurant->status instanceof RestaurantStatus ? $restaurant->status : RestaurantStatus::from((string) $restaurant->status);
        if (! in_array($current, $allowed, true)) {
            return ApiResponse::error('invalid_status_transition', "Cannot transition restaurant from {$current->value} to {$target->value}.", 422);
        }

        DB::transaction(function () use ($request, $restaurant, $target, $action, $current): void {
            $restaurant->status = $target;
            if ($target === RestaurantStatus::Active) {
                $restaurant->approved_at = now();
            }
            $restaurant->save();

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => $action,
                'entity_type' => Restaurant::class,
                'entity_id' => $restaurant->id,
                'metadata' => ['from' => $current->value, 'to' => $target->value],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);
        });

        return ApiResponse::success(new RestaurantResource($restaurant->fresh()));
    }
}
