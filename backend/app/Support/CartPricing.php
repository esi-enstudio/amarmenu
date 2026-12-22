<?php

namespace App\Support;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuProduct;
use App\Models\MenuProductVariant;
use Illuminate\Validation\ValidationException;

class CartPricing
{
    /**
     * @return array{
     *     items: array<int, array{
     *         cart_item_id:string,
     *         product_id:string,
     *         variant_id:?string,
     *         variant_name:?string,
     *         name:string,
     *         quantity:int,
     *         unit_price:string,
     *         line_total:string
     *     }>,
     *     subtotal: string,
     *     total: string,
     *     currency: string
     * }
     */
    public static function summarize(Cart $cart): array
    {
        $cartItems = CartItem::query()->where('cart_id', $cart->id)->get();
        $products = MenuProduct::query()
            ->where('restaurant_id', $cart->restaurant_id)
            ->whereIn('id', $cartItems->pluck('menu_product_id'))
            ->get()
            ->keyBy('id');
        $variants = MenuProductVariant::query()
            ->whereIn('id', $cartItems->pluck('menu_product_variant_id')->filter())
            ->get()
            ->keyBy('id');
        $restaurantCurrency = (string) $cart->restaurant()->value('currency');

        foreach ($products as $product) {
            if ($product->currency !== $restaurantCurrency) {
                throw ValidationException::withMessages([
                    'product_id' => 'The selected product currency does not match the restaurant currency.',
                ]);
            }
        }

        $items = [];
        $subtotal = 0.0;

        foreach ($cartItems as $cartItem) {
            $product = $products->get($cartItem->menu_product_id);
            if ($product === null || ! $product->is_available) {
                continue;
            }

            $variant = $cartItem->menu_product_variant_id === null
                ? null
                : $variants->get($cartItem->menu_product_variant_id);
            if (
                ($product->is_variable && ($variant === null || $variant->menu_product_id !== $product->id))
                || (! $product->is_variable && $variant !== null)
            ) {
                continue;
            }

            $unitPrice = (string) ($variant?->price ?? $product->price);
            $lineTotal = number_format((float) $unitPrice * $cartItem->quantity, 2, '.', '');
            $subtotal += (float) $lineTotal;
            $items[] = [
                'cart_item_id' => $cartItem->id,
                'product_id' => $product->id,
                'variant_id' => $variant?->id,
                'variant_name' => $variant?->name,
                'name' => $variant === null ? $product->name : "{$product->name} · {$variant->name}",
                'quantity' => $cartItem->quantity,
                'unit_price' => $unitPrice,
                'line_total' => $lineTotal,
            ];
        }

        return [
            'items' => $items,
            'subtotal' => number_format($subtotal, 2, '.', ''),
            'total' => number_format($subtotal, 2, '.', ''),
            'currency' => $restaurantCurrency,
        ];
    }
}
