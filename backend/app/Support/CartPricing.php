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
     *         special_instructions:?string,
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
        $subtotalMinorUnits = 0;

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

            $unitPriceMinorUnits = self::minorUnits((string) ($variant?->price ?? $product->price));
            $lineTotalMinorUnits = $unitPriceMinorUnits * $cartItem->quantity;
            $subtotalMinorUnits += $lineTotalMinorUnits;
            $items[] = [
                'cart_item_id' => $cartItem->id,
                'product_id' => $product->id,
                'variant_id' => $variant?->id,
                'variant_name' => $variant?->name,
                'name' => $variant === null ? $product->name : "{$product->name} · {$variant->name}",
                'quantity' => $cartItem->quantity,
                'special_instructions' => $cartItem->special_instructions,
                'unit_price' => self::formatMinorUnits($unitPriceMinorUnits),
                'line_total' => self::formatMinorUnits($lineTotalMinorUnits),
            ];
        }

        return [
            'items' => $items,
            'subtotal' => self::formatMinorUnits($subtotalMinorUnits),
            'total' => self::formatMinorUnits($subtotalMinorUnits),
            'currency' => $restaurantCurrency,
        ];
    }

    private static function minorUnits(string $amount): int
    {
        if (! preg_match('/^(?<whole>\d+)(?:\.(?<fraction>\d{1,2}))?$/', $amount, $matches)) {
            throw new \InvalidArgumentException('Money amount must be a non-negative decimal with at most two places.');
        }

        $fraction = str_pad($matches['fraction'] ?? '', 2, '0');

        return ((int) $matches['whole'] * 100) + (int) $fraction;
    }

    private static function formatMinorUnits(int $amount): string
    {
        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }
}
