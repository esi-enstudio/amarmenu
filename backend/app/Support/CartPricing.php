<?php

namespace App\Support;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuProduct;
use Illuminate\Validation\ValidationException;

class CartPricing
{
    /**
     * @return array{
     *     items: array<int, array{product_id:string,name:string,quantity:int,unit_price:string,line_total:string}>,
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

            $unitPrice = (string) $product->price;
            $lineTotal = number_format((float) $unitPrice * $cartItem->quantity, 2, '.', '');
            $subtotal += (float) $lineTotal;
            $items[] = [
                'product_id' => $product->id,
                'name' => $product->name,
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
