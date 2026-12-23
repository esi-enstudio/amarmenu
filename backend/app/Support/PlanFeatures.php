<?php

namespace App\Support;

final class PlanFeatures
{
    public const VARIABLE_PRODUCTS = 'variable_products';

    public const PRODUCT_GALLERY = 'product_gallery';

    /**
     * @return array<int, string>
     */
    public static function keys(): array
    {
        return [
            self::VARIABLE_PRODUCTS,
            self::PRODUCT_GALLERY,
        ];
    }

    /**
     * @return array<string, bool>
     */
    public static function defaults(): array
    {
        return [
            self::VARIABLE_PRODUCTS => true,
            self::PRODUCT_GALLERY => true,
        ];
    }

    /**
     * @param  array<string, mixed>|null  $stored
     * @return array<string, bool>
     */
    public static function resolve(?array $stored): array
    {
        $resolved = self::defaults();

        foreach ($stored ?? [] as $key => $value) {
            if (in_array($key, self::keys(), true)) {
                $resolved[$key] = (bool) $value;
            }
        }

        return $resolved;
    }

    /**
     * @param  array<string, mixed>|null  $stored
     */
    public static function allows(?array $stored, string $feature): bool
    {
        return self::resolve($stored)[$feature] ?? false;
    }
}
