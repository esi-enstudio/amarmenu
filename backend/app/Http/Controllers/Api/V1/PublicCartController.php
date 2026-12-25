<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\FulfillmentType;
use App\Http\Controllers\Controller;
use App\Http\Requests\AddCartItemRequest;
use App\Http\Requests\CreateCartRequest;
use App\Http\Requests\UpdateCartItemRequest;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Support\ApiResponse;
use App\Support\CartPricing;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PublicCartController extends Controller
{
    public function show(Request $request, string $slug): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $cart = $this->cartForToken($request, $restaurant);

        return $this->respondWithCart($cart);
    }

    public function store(CreateCartRequest $request, string $slug): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $attributes = $request->validated();
        $fulfillmentType = FulfillmentType::from($attributes['fulfillment_type']);
        $table = null;

        if ($fulfillmentType === FulfillmentType::DineIn) {
            $table = RestaurantTable::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('code', $attributes['table_code'])
                ->where('is_active', true)
                ->first();

            if ($table === null) {
                throw ValidationException::withMessages([
                    'table_code' => 'The selected table code is invalid.',
                ]);
            }
        }

        $token = $request->header('X-Cart-Token');
        $existingCart = is_string($token) && $token !== ''
            ? Cart::query()
                ->where('token', $token)
                ->where(function (Builder $query): void {
                    $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->first()
            : null;

        if ($existingCart !== null) {
            if (
                $existingCart->restaurant_id !== $restaurant->id
                || $existingCart->restaurant_table_id !== $table?->id
                || $existingCart->fulfillment_type !== $fulfillmentType
            ) {
                return ApiResponse::error(
                    'cart_context_mismatch',
                    'This cart belongs to a different restaurant or fulfillment context.',
                    409,
                );
            }

            return $this->respondWithCart($existingCart);
        }

        $cart = Cart::query()->create([
            'restaurant_id' => $restaurant->id,
            'restaurant_table_id' => $table?->id,
            'token' => Str::random(64),
            'fulfillment_type' => $fulfillmentType,
            'expires_at' => now()->addDays(7),
        ]);

        return $this->respondWithCart($cart, 201, $cart->token);
    }

    public function destroy(Request $request, string $slug): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $cart = $this->cartForToken($request, $restaurant);
        $cart->delete();

        return ApiResponse::success();
    }

    public function storeItem(AddCartItemRequest $request, string $slug): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $cart = $this->cartForToken($request, $restaurant);
        $attributes = $request->validated();
        $product = MenuProduct::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_available', true)
            ->whereHas('category', fn (Builder $query): Builder => $query->where('is_active', true))
            ->whereKey($attributes['product_id'])
            ->first();

        if ($product === null) {
            throw ValidationException::withMessages([
                'product_id' => 'The selected product is not available.',
            ]);
        }

        if ($product->currency !== $restaurant->currency) {
            throw ValidationException::withMessages([
                'product_id' => 'The selected product currency does not match the restaurant currency.',
            ]);
        }

        $variantId = $attributes['variant_id'] ?? null;
        $variant = $product->variants()->whereKey($variantId)->first();

        if ($product->is_variable && $variant === null) {
            throw ValidationException::withMessages([
                'variant_id' => 'Choose an available option for this product.',
            ]);
        }
        if (! $product->is_variable && $variantId !== null) {
            throw ValidationException::withMessages([
                'variant_id' => 'This product does not have selectable options.',
            ]);
        }

        CartPricing::summarize($cart);

        DB::transaction(function () use ($cart, $product, $variant, $attributes): void {
            $lockedCart = Cart::query()->whereKey($cart->id)->lockForUpdate()->firstOrFail();
            $cartItem = $lockedCart->items()
                ->where('menu_product_id', $product->id)
                ->when(
                    $variant === null,
                    fn ($query) => $query->whereNull('menu_product_variant_id'),
                    fn ($query) => $query->where('menu_product_variant_id', $variant->id),
                )
                ->lockForUpdate()
                ->first();
            $quantity = ($cartItem?->quantity ?? 0) + $attributes['quantity'];

            if ($quantity > 50) {
                throw ValidationException::withMessages([
                    'quantity' => 'The total quantity for this cart line may not exceed 50.',
                ]);
            }

            if ($cartItem === null) {
                $lockedCart->items()->create([
                    'menu_product_id' => $product->id,
                    'menu_product_variant_id' => $variant?->id,
                    'quantity' => $quantity,
                    'special_instructions' => $attributes['special_instructions'] ?? null,
                ]);

                return;
            }

            $cartItem->update([
                'quantity' => $quantity,
                ...array_intersect_key($attributes, ['special_instructions' => true]),
            ]);
        });

        CartPricing::summarize($cart);

        return $this->respondWithCart($cart, 201);
    }

    public function updateItem(UpdateCartItemRequest $request, string $slug, string $product): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $cart = $this->cartForToken($request, $restaurant);
        CartPricing::summarize($cart);
        $cartItem = $this->cartItemForIdentifier($cart, $product);

        $cartItem->update($request->validated());

        return $this->respondWithCart($cart);
    }

    public function destroyItem(Request $request, string $slug, string $product): JsonResponse
    {
        $restaurant = $this->activeRestaurant($slug);
        $cart = $this->cartForToken($request, $restaurant);
        $cartItem = $this->cartItemForIdentifier($cart, $product);
        $cartItem->delete();

        return $this->respondWithCart($cart);
    }

    private function activeRestaurant(string $slug): Restaurant
    {
        return Restaurant::query()->active()->where('slug', $slug)->firstOrFail();
    }

    private function cartItemForIdentifier(Cart $cart, string $identifier): CartItem
    {
        $item = CartItem::query()
            ->where('cart_id', $cart->id)
            ->whereKey($identifier)
            ->first();

        if ($item !== null) {
            return $item;
        }

        $legacyMatches = CartItem::query()
            ->where('cart_id', $cart->id)
            ->where('menu_product_id', $identifier)
            ->get();
        if ($legacyMatches->count() !== 1) {
            abort(404);
        }

        return $legacyMatches->firstOrFail();
    }

    private function cartForToken(Request $request, Restaurant $restaurant): Cart
    {
        $token = $request->header('X-Cart-Token');
        if (! is_string($token) || $token === '') {
            abort(404);
        }

        return Cart::query()
            ->with('table')
            ->where('restaurant_id', $restaurant->id)
            ->where('token', $token)
            ->where(function (Builder $query): void {
                $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->firstOrFail();
    }

    private function respondWithCart(Cart $cart, int $status = 200, ?string $cookieToken = null): JsonResponse
    {
        $cart->loadMissing('table');

        $response = ApiResponse::success(
            (new CartResource($cart))->resolve(request()),
            status: $status,
        );

        if ($cookieToken !== null) {
            $response->withCookie(cookie(
                'amarmenu_cart',
                $cookieToken,
                10080,
                '/',
                null,
                request()->isSecure() || app()->environment('production'),
                true,
                false,
                'lax',
            ));
        }

        return $response;
    }
}
