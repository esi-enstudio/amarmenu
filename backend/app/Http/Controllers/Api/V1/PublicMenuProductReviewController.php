<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMenuProductReviewRequest;
use App\Http\Resources\MenuProductReviewResource;
use App\Models\MenuProduct;
use App\Models\MenuProductReview;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Pagination\CursorPagination;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class PublicMenuProductReviewController extends Controller
{
    public function index(Request $request, string $slug, string $product): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $menuProduct = $this->availableProduct($restaurant, $product);

        CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $perPage = CursorPagination::resolvePerPage($request, 10, 50);

        $reviews = $this->reviewQuery($restaurant, $menuProduct)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage);

        $summary = $this->reviewQuery($restaurant, $menuProduct)
            ->selectRaw('AVG(rating) as average, COUNT(*) as total')
            ->first();

        $total = (int) ($summary?->total ?? 0);

        return ApiResponse::success(
            MenuProductReviewResource::collection($reviews->items())->resolve($request),
            array_merge(CursorPagination::meta($reviews), [
                'average' => $total > 0 ? round((float) $summary->average, 1) : null,
                'total' => $total,
            ]),
        );
    }

    public function store(StoreMenuProductReviewRequest $request, string $slug, string $product): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $menuProduct = $this->availableProduct($restaurant, $product);
        $attributes = $request->validated();

        $limiterKey = 'menu_review:'.$menuProduct->id.'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($limiterKey, 5)) {
            return ApiResponse::error('too_many_requests', 'Too many review submissions. Please try again later.', 429);
        }

        $review = MenuProductReview::query()->create([
            'restaurant_id' => $restaurant->id,
            'menu_product_id' => $menuProduct->id,
            'reviewer_name' => $attributes['reviewer_name'] ?? null,
            'rating' => (float) $attributes['rating'],
            'comment' => $attributes['comment'] ?? null,
        ]);
        RateLimiter::hit($limiterKey, 600);

        return ApiResponse::success(
            (new MenuProductReviewResource($review))->resolve($request),
            status: 201,
        );
    }

    private function activeRestaurant(string $slug): Restaurant
    {
        return Restaurant::query()->active()->where('slug', $slug)->firstOrFail();
    }

    private function availableProduct(Restaurant $restaurant, string $product): MenuProduct
    {
        return MenuProduct::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_available', true)
            ->whereKey($product)
            ->firstOrFail();
    }

    private function reviewQuery(Restaurant $restaurant, MenuProduct $menuProduct): Builder
    {
        return MenuProductReview::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('menu_product_id', $menuProduct->id);
    }
}
