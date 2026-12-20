<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RestaurantResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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
