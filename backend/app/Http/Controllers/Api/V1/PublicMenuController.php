<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\MenuCategoryResource;
use App\Http\Resources\MenuProductResource;
use App\Http\Resources\RestaurantResource;
use App\Models\MenuCategory;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PublicMenuController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $restaurant = Restaurant::query()->where('slug', $slug)->first();
        if (! $restaurant || $restaurant->status !== RestaurantStatus::Active) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        $categories = MenuCategory::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->with(['products' => function ($q) {
                $q->where('is_available', true)->orderBy('sort_order')->orderBy('name');
            }])
            ->get();

        return ApiResponse::success([
            'restaurant' => new RestaurantResource($restaurant),
            'categories' => MenuCategoryResource::collection($categories)->resolve(),
        ]);
    }
}
