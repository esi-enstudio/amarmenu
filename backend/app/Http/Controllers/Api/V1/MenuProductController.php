<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMenuProductRequest;
use App\Http\Requests\UpdateMenuProductRequest;
use App\Http\Resources\MenuProductResource;
use App\Http\Resources\MenuProductReviewResource;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\MenuProductReview;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\ImageCompressor;
use App\Support\Pagination\CursorPagination;
use App\Support\PlanFeatures;
use App\Support\SubscriptionLimitService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class MenuProductController extends Controller
{
    public function __construct(private readonly SubscriptionLimitService $subscriptionLimits) {}

    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [MenuProduct::class, $restaurant]);
        $cursor = CursorPagination::resolveCursor($request, ['sort_order', 'name', 'id']);
        $perPage = CursorPagination::resolvePerPage($request, 10, 50);
        $search = $request->query('q');
        $search = is_string($search) ? mb_strtolower(mb_substr(trim($search), 0, 100)) : '';
        $categoryId = $request->query('menu_category_id');
        $categoryId = is_string($categoryId) && $categoryId !== '' ? $categoryId : null;

        if ($categoryId !== null && ! Str::isUuid($categoryId)) {
            return ApiResponse::error('validation_error', 'Selected category is invalid.', 422, 'menu_category_id');
        }

        $payload = CacheVersion::remember(
            "restaurant:{$restaurant->id}:content",
            'admin_products_v4_'.hash('sha256', json_encode([
                $perPage,
                $cursor,
                $search,
                $categoryId,
            ], JSON_THROW_ON_ERROR)),
            static function () use ($restaurant, $perPage, $cursor, $search, $categoryId): array {
                $query = MenuProduct::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->with(['images', 'variants'])
                    ->withAvg('reviews', 'rating')
                    ->withCount('reviews');

                if ($categoryId !== null) {
                    $query->where('menu_category_id', $categoryId);
                }

                if ($search !== '') {
                    $searchTerm = '%'.$search.'%';
                    $query->where(static function (Builder $query) use ($searchTerm): void {
                        $query->whereRaw('LOWER(name) LIKE ?', [$searchTerm])
                            ->orWhereRaw('LOWER(description) LIKE ?', [$searchTerm]);
                    });
                }

                $products = $query->orderBy('sort_order')
                    ->orderBy('name')
                    ->orderBy('id')
                    ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

                return [
                    'data' => MenuProductResource::collection($products->items())->resolve(),
                    'meta' => CursorPagination::meta($products),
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
        $this->authorize('viewAny', [MenuProduct::class, $restaurant]);

        $summary = CacheVersion::remember(
            "restaurant:{$restaurant->id}:content",
            'admin_products_summary_v1',
            static function () use ($restaurant): array {
                $products = MenuProduct::query()->where('restaurant_id', $restaurant->id);
                $categoryCounts = (clone $products)
                    ->select('menu_category_id')
                    ->selectRaw('COUNT(*) as products_count')
                    ->groupBy('menu_category_id')
                    ->get()
                    ->mapWithKeys(static fn (MenuProduct $row): array => [
                        $row->menu_category_id => (int) $row->products_count,
                    ])
                    ->all();

                return [
                    'product_count' => (clone $products)->count(),
                    'max_sort_order' => (int) ((clone $products)->max('sort_order') ?? 0),
                    'category_counts' => $categoryCounts,
                ];
            },
        );

        return ApiResponse::success(is_array($summary) ? $summary : []);
    }

    public function show(Restaurant $restaurant, MenuProduct $product): JsonResponse
    {
        $this->ensureBelongsToRestaurant($product, $restaurant);
        $this->authorize('viewAny', [MenuProduct::class, $restaurant]);

        return ApiResponse::success(
            new MenuProductResource($product
                ->load(['images', 'variants'])
                ->loadAvg('reviews', 'rating')
                ->loadCount('reviews')),
        );
    }

    public function reviews(Request $request, Restaurant $restaurant, MenuProduct $product): JsonResponse
    {
        $this->ensureBelongsToRestaurant($product, $restaurant);
        $this->authorize('viewAny', [MenuProduct::class, $restaurant]);

        CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $perPage = CursorPagination::resolvePerPage($request, 10, 50);
        $reviews = MenuProductReview::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('menu_product_id', $product->id)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage);

        return ApiResponse::success(
            MenuProductReviewResource::collection($reviews->items())->resolve($request),
            CursorPagination::meta($reviews),
        );
    }

    public function store(StoreMenuProductRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('create', [MenuProduct::class, $restaurant]);
        $data = $request->validated();
        $mainImage = $request->file('image');
        $mainImage = $mainImage instanceof UploadedFile ? $mainImage : null;
        $galleryImages = $this->uniqueUploadedImages(
            $this->uploadedImages($request, includeLegacyImage: false),
            $mainImage,
        );
        $images = $mainImage instanceof UploadedFile ? [$mainImage, ...$galleryImages] : $galleryImages;
        $imageLimit = $this->imageLimit($restaurant);
        $isVariable = $request->boolean('is_variable');
        $variants = $data['variants'] ?? [];

        if ($isVariable && ! $this->planAllows($restaurant, PlanFeatures::VARIABLE_PRODUCTS)) {
            return $this->featureUnavailable('is_variable', 'Your current plan does not include variable products.');
        }

        if ($galleryImages !== [] && ! $this->planAllows($restaurant, PlanFeatures::PRODUCT_GALLERY)) {
            return $this->featureUnavailable('images', 'Your current plan does not include product gallery images.');
        }

        if (count($images) > $imageLimit) {
            return $this->imageLimitError();
        }

        $this->subscriptionLimits->ensureCanCreateProduct($restaurant);

        $category = $this->resolveCategory($restaurant, $data['menu_category_id']);
        $this->validateVariantsBelongToProduct(null, $variants);

        $storedPaths = [];
        try {
            foreach ($images as $image) {
                $storedPaths[] = ImageCompressor::store($image, "restaurants/{$restaurant->id}/menu");
            }

            $product = DB::transaction(function () use ($data, $isVariable, $restaurant, $category, $variants, $storedPaths): MenuProduct {
                $this->subscriptionLimits->ensureCanCreateProduct($restaurant);
                $product = MenuProduct::create([
                    'restaurant_id' => $restaurant->id,
                    'menu_category_id' => $category->id,
                    'name' => $data['name'],
                    'description' => $data['description'] ?? null,
                    'price' => $isVariable ? collect($variants)->min('price') : $data['price'],
                    'currency' => $data['currency'] ?? $restaurant->currency ?? 'BDT',
                    'image_path' => $storedPaths[0] ?? null,
                    'is_variable' => $isVariable,
                    'is_available' => $data['is_available'] ?? true,
                    'sort_order' => $data['sort_order'] ?? 0,
                ]);
                $this->syncVariants($product, $isVariable, $variants);
                $this->createGalleryImages($product, array_slice($storedPaths, 1));

                return $product;
            });
        } catch (Throwable $exception) {
            if ($storedPaths !== []) {
                Storage::disk('public')->delete($storedPaths);
            }

            throw $exception;
        }

        return ApiResponse::success(new MenuProductResource($product->load(['images', 'variants'])->loadAvg('reviews', 'rating')->loadCount('reviews')), null, 201);
    }

    public function update(UpdateMenuProductRequest $request, Restaurant $restaurant, MenuProduct $product): JsonResponse
    {
        $this->ensureBelongsToRestaurant($product, $restaurant);
        $this->authorize('update', $product);
        $data = $request->validated();
        $hasVariants = array_key_exists('variants', $data);
        $shouldSyncVariants = $hasVariants || array_key_exists('is_variable', $data);
        $isVariable = array_key_exists('is_variable', $data)
            ? $request->boolean('is_variable')
            : $product->is_variable;
        $variants = $data['variants'] ?? [];
        unset($data['variants'], $data['is_variable']);

        if ($isVariable && ! $product->is_variable && ! $this->planAllows($restaurant, PlanFeatures::VARIABLE_PRODUCTS)) {
            return $this->featureUnavailable('is_variable', 'Your current plan does not include variable products.');
        }

        if ($isVariable) {
            $data['price'] = $hasVariants
                ? collect($variants)->min('price')
                : ($product->variants()->min('price') ?? $product->price);
        }
        if ($hasVariants) {
            $this->validateVariantsBelongToProduct($product, $variants);
        }

        if (array_key_exists('menu_category_id', $data)) {
            $category = $this->resolveCategory($restaurant, $data['menu_category_id']);
            $data['menu_category_id'] = $category->id;
        }

        if (array_key_exists('currency', $data) && $data['currency'] === null) {
            $data['currency'] = $restaurant->currency;
        }

        $product->load('images');
        $legacyImage = $request->file('image');
        $legacyImage = $legacyImage instanceof UploadedFile ? $legacyImage : null;
        $newImages = $this->uniqueUploadedImages(
            $this->uploadedImages($request, includeLegacyImage: false),
            $legacyImage,
        );

        if ($newImages !== [] && ! $this->planAllows($restaurant, PlanFeatures::PRODUCT_GALLERY)) {
            return $this->featureUnavailable('images', 'Your current plan does not include product gallery images.');
        }

        $removeImageIds = $data['remove_images'] ?? [];
        $imagesToRemove = $product->images->whereIn('id', $removeImageIds);

        if ($imagesToRemove->count() !== count($removeImageIds)) {
            return ApiResponse::error(
                'validation_error',
                'One or more selected product images are invalid.',
                422,
                'remove_images',
            );
        }

        $removePrimary = $request->boolean('remove_image') && $product->image_path !== null;
        $existingImageCount = ($product->image_path ? 1 : 0) + $product->images->count();
        $replacingPrimary = $legacyImage instanceof UploadedFile && $product->image_path !== null && ! $removePrimary;
        $addedImageCount = count($newImages) + ($legacyImage instanceof UploadedFile && ! $replacingPrimary ? 1 : 0);
        $finalImageCount = $existingImageCount - $imagesToRemove->count() - ($removePrimary ? 1 : 0) + $addedImageCount;

        if ($addedImageCount > 0 && $finalImageCount > $this->imageLimit($restaurant)) {
            return $this->imageLimitError();
        }

        unset($data['image'], $data['images'], $data['remove_image'], $data['remove_images']);
        DB::transaction(function () use ($product, $data, $isVariable, $shouldSyncVariants, $variants): void {
            $product->fill($data);
            $product->is_variable = $isVariable;
            $product->save();

            if ($shouldSyncVariants) {
                $this->syncVariants($product, $isVariable, $variants);
            }
        });

        if ($removePrimary) {
            Storage::disk('public')->delete($product->image_path);
            $product->image_path = null;
        }

        foreach ($imagesToRemove as $image) {
            Storage::disk('public')->delete($image->image_path);
            $image->delete();
        }

        if ($legacyImage instanceof UploadedFile) {
            if ($product->image_path) {
                Storage::disk('public')->delete($product->image_path);
            }

            $product->image_path = ImageCompressor::store($legacyImage, "restaurants/{$restaurant->id}/menu");
        }

        $this->promoteFirstImage($product);
        $this->appendImages($product, $restaurant, $newImages);
        $product->save();

        return ApiResponse::success(new MenuProductResource($product->load(['images', 'variants'])->loadAvg('reviews', 'rating')->loadCount('reviews')));
    }

    public function destroy(Request $request, Restaurant $restaurant, MenuProduct $product): JsonResponse
    {
        $this->ensureBelongsToRestaurant($product, $restaurant);
        $this->authorize('delete', $product);
        $product->load('images');
        Storage::disk('public')->delete($this->imagePaths($product));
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

    /**
     * @param  array<int, array{id?: string|null, name: string, price: numeric-string|int|float}>  $variants
     */
    private function validateVariantsBelongToProduct(?MenuProduct $product, array $variants): void
    {
        $submittedIds = collect($variants)
            ->pluck('id')
            ->filter()
            ->values();

        if ($submittedIds->isEmpty()) {
            return;
        }

        $existingIds = $product === null
            ? collect()
            : $product->variants()->whereIn('id', $submittedIds)->pluck('id');

        if ($existingIds->count() !== $submittedIds->count()) {
            throw ValidationException::withMessages([
                'variants' => 'One or more selected options do not belong to this product.',
            ]);
        }
    }

    /**
     * @param  array<int, array{id?: string|null, name: string, price: numeric-string|int|float}>  $variants
     */
    private function syncVariants(MenuProduct $product, bool $isVariable, array $variants): void
    {
        if (! $isVariable) {
            $product->variants()->delete();

            return;
        }

        $retainedIds = [];

        foreach (array_values($variants) as $sortOrder => $attributes) {
            $variantAttributes = [
                'name' => trim($attributes['name']),
                'price' => $attributes['price'],
                'sort_order' => $sortOrder,
            ];
            $variantId = $attributes['id'] ?? null;

            $variant = $variantId
                ? $product->variants()->whereKey($variantId)->firstOrFail()
                : $product->variants()->make();

            $variant->fill($variantAttributes);
            $product->variants()->save($variant);
            $retainedIds[] = $variant->id;
        }

        $product->variants()->whereNotIn('id', $retainedIds)->delete();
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

    /**
     * @return array<int, UploadedFile>
     */
    private function uploadedImages(StoreMenuProductRequest|UpdateMenuProductRequest $request, bool $includeLegacyImage = true): array
    {
        $images = $request->file('images', []);
        $images = is_array($images) ? $images : [];
        $legacyImage = $includeLegacyImage ? $request->file('image') : null;

        if ($legacyImage instanceof UploadedFile) {
            array_unshift($images, $legacyImage);
        }

        return array_values(array_filter($images, static fn (mixed $image): bool => $image instanceof UploadedFile));
    }

    /**
     * @param  array<int, UploadedFile>
     */
    private function uniqueUploadedImages(array $images, ?UploadedFile $exclude = null): array
    {
        $seen = [];
        if ($exclude instanceof UploadedFile) {
            $seen[$this->imageFingerprint($exclude)] = true;
        }

        $unique = [];
        foreach ($images as $image) {
            $fingerprint = $this->imageFingerprint($image);
            if (isset($seen[$fingerprint])) {
                continue;
            }
            $seen[$fingerprint] = true;
            $unique[] = $image;
        }

        return $unique;
    }

    private function imageFingerprint(UploadedFile $image): string
    {
        $path = $image->getRealPath();
        if (is_string($path) && $path !== '' && is_file($path)) {
            $hash = @hash_file('sha256', $path);
            if (is_string($hash)) {
                return $hash;
            }
        }

        return 'unhashable:'.spl_object_id($image);
    }

    private function imageLimit(Restaurant $restaurant): int
    {
        $restaurant->loadMissing('subscriptionPlan');

        return $restaurant->subscriptionPlan?->max_images_per_product ?? 1;
    }

    private function planAllows(Restaurant $restaurant, string $feature): bool
    {
        $restaurant->loadMissing('subscriptionPlan');

        return PlanFeatures::allows($restaurant->subscriptionPlan?->feature_flags, $feature);
    }

    private function featureUnavailable(string $field, string $message): JsonResponse
    {
        return ApiResponse::error('feature_unavailable', $message, 422, $field);
    }

    private function imageLimitError(): JsonResponse
    {
        return ApiResponse::error(
            'image_limit_exceeded',
            'Your plan does not allow that many images for one product.',
            422,
            'images',
        );
    }

    /**
     * @param  array<int, string>  $imagePaths
     */
    private function createGalleryImages(MenuProduct $product, array $imagePaths): void
    {
        $sortOrder = (int) ($product->images()->max('sort_order') ?? 0);

        foreach ($imagePaths as $imagePath) {
            $product->images()->create([
                'image_path' => $imagePath,
                'sort_order' => ++$sortOrder,
            ]);
        }
    }

    /**
     * @param  array<int, UploadedFile>  $images
     */
    private function appendImages(MenuProduct $product, Restaurant $restaurant, array $images): void
    {
        $sortOrder = (int) ($product->images()->max('sort_order') ?? 0);

        foreach ($images as $image) {
            $imagePath = ImageCompressor::store($image, "restaurants/{$restaurant->id}/menu");

            if ($product->image_path === null) {
                $product->image_path = $imagePath;

                continue;
            }

            $product->images()->create([
                'image_path' => $imagePath,
                'sort_order' => ++$sortOrder,
            ]);
        }

        $product->save();
    }

    private function promoteFirstImage(MenuProduct $product): void
    {
        if ($product->image_path !== null) {
            return;
        }

        $firstImage = $product->images()->first();
        if ($firstImage === null) {
            return;
        }

        $product->image_path = $firstImage->image_path;
        $firstImage->delete();
    }

    /**
     * @return array<int, string>
     */
    private function imagePaths(MenuProduct $product): array
    {
        $paths = $product->images->pluck('image_path')->all();
        if ($product->image_path !== null) {
            array_unshift($paths, $product->image_path);
        }

        return $paths;
    }
}
