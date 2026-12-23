<?php

namespace App\Support;

use InvalidArgumentException;

final class DecimalAmount
{
    private const MAX_MINOR_UNITS = 999999999999;

    public static function minorUnits(string $amount): int
    {
        if (! preg_match('/^(?<whole>\d+)(?:\.(?<fraction>\d{1,2}))?$/', $amount, $matches)) {
            throw new InvalidArgumentException('Money amount must be a non-negative decimal with at most two places.');
        }

        $whole = ltrim($matches['whole'], '0');
        $whole = $whole === '' ? '0' : $whole;
        if (
            strlen($whole) > 10
            || (strlen($whole) === 10 && strcmp($whole, '9999999999') > 0)
        ) {
            throw new InvalidArgumentException('Money amount exceeds the supported decimal range.');
        }

        $amountInMinorUnits = ((int) $whole * 100) + (int) str_pad($matches['fraction'] ?? '', 2, '0');
        if ($amountInMinorUnits > self::MAX_MINOR_UNITS) {
            throw new InvalidArgumentException('Money amount exceeds the supported decimal range.');
        }

        return $amountInMinorUnits;
    }

    public static function formatMinorUnits(int $amount): string
    {
        self::assertMinorUnits($amount);

        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }

    public static function add(int $left, int $right): int
    {
        self::assertMinorUnits($left);
        self::assertMinorUnits($right);

        if ($left > self::MAX_MINOR_UNITS - $right) {
            throw new InvalidArgumentException('Money total exceeds the supported decimal range.');
        }

        return $left + $right;
    }

    public static function multiply(int $minorUnits, int $quantity): int
    {
        self::assertMinorUnits($minorUnits);

        if ($quantity < 0 || ($quantity > 0 && $minorUnits > intdiv(self::MAX_MINOR_UNITS, $quantity))) {
            throw new InvalidArgumentException('Money total exceeds the supported decimal range.');
        }

        return $minorUnits * $quantity;
    }

    public static function addCartAmounts(int $left, int $right): int
    {
        if ($left < 0 || $right < 0 || $left > PHP_INT_MAX - $right) {
            throw new InvalidArgumentException('Cart total exceeds the supported integer range.');
        }

        return $left + $right;
    }

    public static function formatCartTotalMinorUnits(int $amount): string
    {
        if ($amount < 0) {
            throw new InvalidArgumentException('Cart totals must be non-negative.');
        }

        return intdiv($amount, 100).'.'.str_pad((string) ($amount % 100), 2, '0', STR_PAD_LEFT);
    }

    /**
     * @param  iterable<string>  $amounts
     */
    public static function sum(iterable $amounts): string
    {
        $totalMinorUnits = 0;
        foreach ($amounts as $amount) {
            if (! is_string($amount)) {
                throw new InvalidArgumentException('Money amounts must be decimal strings.');
            }

            $totalMinorUnits = self::add($totalMinorUnits, self::minorUnits($amount));
        }

        return self::formatMinorUnits($totalMinorUnits);
    }

    private static function assertMinorUnits(int $amount): void
    {
        if ($amount < 0 || $amount > self::MAX_MINOR_UNITS) {
            throw new InvalidArgumentException('Money amount exceeds the supported decimal range.');
        }
    }
}
