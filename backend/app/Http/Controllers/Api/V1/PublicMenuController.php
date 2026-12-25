<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\MenuCategoryResource;
use App\Http\Resources\PublicRestaurantResource;
use App\Models\MenuCategory;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use Illuminate\Http\JsonResponse;

class PublicMenuController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $restaurantId = CacheVersion::remember(
            'restaurant-slugs',
            $slug,
            static fn (): ?string => Restaurant::query()->where('slug', $slug)->value('id'),
        );

        if (! is_string($restaurantId) || $restaurantId === '') {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        $payload = CacheVersion::remember(
            "restaurant:{$restaurantId}:content",
            'public_menu_v5',
            static function () use ($restaurantId): ?array {
                $restaurant = Restaurant::query()->find($restaurantId);
                if (! $restaurant || $restaurant->status !== RestaurantStatus::Active) {
                    return null;
                }

                $categories = MenuCategory::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderBy('name')
                    ->with(['products' => function ($q) {
                        $q->where('is_available', true)
                            ->withAvg('reviews', 'rating')
                            ->withCount('reviews')
                            ->withSum('orderItems as ordered_quantity_sum', 'quantity')
                            ->orderBy('sort_order')
                            ->orderBy('name');
                    }, 'products.images', 'products.variants'])
                    ->get();

                return [
                    'restaurant' => (new PublicRestaurantResource($restaurant))->resolve(),
                    'categories' => MenuCategoryResource::collection($categories)->resolve(),
                ];
            },
        );

        if (! is_array($payload)) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        return ApiResponse::success($payload);
    }
}
