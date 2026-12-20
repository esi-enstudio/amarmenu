<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMenuCategoryRequest;
use App\Http\Requests\UpdateMenuCategoryRequest;
use App\Http\Resources\MenuCategoryResource;
use App\Models\MenuCategory;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MenuCategoryController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [MenuCategory::class, $restaurant]);

        $categories = MenuCategory::query()
            ->where('restaurant_id', $restaurant->id)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return ApiResponse::success(MenuCategoryResource::collection($categories)->resolve());
    }

    public function store(StoreMenuCategoryRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('create', [MenuCategory::class, $restaurant]);
        $data = $request->validated();
        $data['restaurant_id'] = $restaurant->id;
        $data['sort_order'] = $data['sort_order'] ?? 0;

        $category = MenuCategory::create($data);

        return ApiResponse::success(new MenuCategoryResource($category), null, 201);
    }

    public function update(UpdateMenuCategoryRequest $request, Restaurant $restaurant, MenuCategory $category): JsonResponse
    {
        $this->ensureBelongsToRestaurant($category, $restaurant);
        $this->authorize('update', $category);
        $category->fill($request->validated());
        $category->save();

        return ApiResponse::success(new MenuCategoryResource($category));
    }

    public function destroy(Request $request, Restaurant $restaurant, MenuCategory $category): JsonResponse
    {
        $this->ensureBelongsToRestaurant($category, $restaurant);
        $this->authorize('delete', $category);
        $category->delete();

        return ApiResponse::success(['deleted' => true]);
    }

    private function ensureBelongsToRestaurant(MenuCategory $category, Restaurant $restaurant): void
    {
        if ($category->restaurant_id !== $restaurant->id) {
            abort(response()->json([
                'data' => null,
                'meta' => null,
                'errors' => [['code' => 'not_found', 'message' => 'Resource not found.']],
            ], 404));
        }
    }
}
