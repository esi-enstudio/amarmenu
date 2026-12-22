<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMenuProductRequest;
use App\Http\Requests\UpdateMenuProductRequest;
use App\Http\Resources\MenuProductResource;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class MenuProductController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [MenuProduct::class, $restaurant]);

        $payload = CacheVersion::remember(
            "restaurant:{$restaurant->id}:content",
            'admin_products',
            static function () use ($restaurant): array {
                $products = MenuProduct::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->orderBy('sort_order')
                    ->orderBy('name')
                    ->get();

                return MenuProductResource::collection($products)->resolve();
            },
        );

        return ApiResponse::success(is_array($payload) ? $payload : []);
    }

    public function store(StoreMenuProductRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('create', [MenuProduct::class, $restaurant]);
        $data = $request->validated();
        $category = $this->resolveCategory($restaurant, $data['menu_category_id']);

        $imagePath = null;
        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store("restaurants/{$restaurant->id}/menu", 'public');
        }

        $product = MenuProduct::create([
            'restaurant_id' => $restaurant->id,
            'menu_category_id' => $category->id,
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'price' => $data['price'],
            'currency' => $data['currency'] ?? $restaurant->currency ?? 'BDT',
            'image_path' => $imagePath,
            'is_available' => $data['is_available'] ?? true,
            'sort_order' => $data['sort_order'] ?? 0,
        ]);

        return ApiResponse::success(new MenuProductResource($product), null, 201);
    }

    public function update(UpdateMenuProductRequest $request, Restaurant $restaurant, MenuProduct $product): JsonResponse
    {
        $this->ensureBelongsToRestaurant($product, $restaurant);
        $this->authorize('update', $product);
        $data = $request->validated();

        if (array_key_exists('menu_category_id', $data)) {
            $category = $this->resolveCategory($restaurant, $data['menu_category_id']);
            $data['menu_category_id'] = $category->id;
        }

        if (array_key_exists('currency', $data) && $data['currency'] === null) {
            $data['currency'] = $restaurant->currency;
        }

        if ($request->boolean('remove_image') && $product->image_path) {
            Storage::disk('public')->delete($product->image_path);
            $data['image_path'] = null;
        }

        if ($request->hasFile('image')) {
            if ($product->image_path) {
                Storage::disk('public')->delete($product->image_path);
            }
            $data['image_path'] = $request->file('image')->store("restaurants/{$restaurant->id}/menu", 'public');
        }

        unset($data['image'], $data['remove_image']);
        $product->fill($data);
        $product->save();

        return ApiResponse::success(new MenuProductResource($product));
    }

    public function destroy(Request $request, Restaurant $restaurant, MenuProduct $product): JsonResponse
    {
        $this->ensureBelongsToRestaurant($product, $restaurant);
        $this->authorize('delete', $product);
        if ($product->image_path) {
            Storage::disk('public')->delete($product->image_path);
        }
        $product->delete();

        return ApiResponse::success(['deleted' => true]);
    }

    private function resolveCategory(Restaurant $restaurant, string $categoryId): MenuCategory
    {
        $category = MenuCategory::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('id', $categoryId)
            ->first();

        if (! $category) {
            abort(response()->json([
                'data' => null,
                'meta' => null,
                'errors' => [['code' => 'validation_error', 'message' => 'Selected category is invalid.', 'field' => 'menu_category_id']],
            ], 422));
        }

        return $category;
    }

    private function ensureBelongsToRestaurant(MenuProduct $product, Restaurant $restaurant): void
    {
        if ($product->restaurant_id !== $restaurant->id) {
            abort(response()->json([
                'data' => null,
                'meta' => null,
                'errors' => [['code' => 'not_found', 'message' => 'Resource not found.']],
            ], 404));
        }
    }
}
