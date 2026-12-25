<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMenuCategoryRequest;
use App\Http\Requests\UpdateMenuCategoryRequest;
use App\Http\Resources\MenuCategoryResource;
use App\Models\MenuCategory;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\Pagination\CursorPagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MenuCategoryController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [MenuCategory::class, $restaurant]);

        $cursor = CursorPagination::resolveCursor($request, ['sort_order', 'name', 'id']);
        $perPage = CursorPagination::resolvePerPage($request, 20, 100);

        $payload = CacheVersion::remember(
            "restaurant:{$restaurant->id}:content",
            'admin_categories_v2_'.hash('sha256', json_encode([$perPage, $cursor], JSON_THROW_ON_ERROR)),
            static function () use ($restaurant, $perPage, $cursor): array {
                $categories = MenuCategory::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->orderBy('sort_order')
                    ->orderBy('name')
                    ->orderBy('id')
                    ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

                return [
                    'data' => MenuCategoryResource::collection($categories->items())->resolve(),
                    'meta' => CursorPagination::meta($categories),
                ];
            },
        );

        return ApiResponse::success(
            is_array($payload['data'] ?? null) ? $payload['data'] : [],
            is_array($payload['meta'] ?? null) ? $payload['meta'] : null,
        );
    }

    public function summary(Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [MenuCategory::class, $restaurant]);

        $summary = CacheVersion::remember(
            "restaurant:{$restaurant->id}:content",
            'admin_categories_summary_v1',
            static function () use ($restaurant): array {
                $categories = MenuCategory::query()->where('restaurant_id', $restaurant->id);

                return [
                    'category_count' => (clone $categories)->count(),
                    'max_sort_order' => (int) ((clone $categories)->max('sort_order') ?? 0),
                ];
            },
        );

        return ApiResponse::success(is_array($summary) ? $summary : []);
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
