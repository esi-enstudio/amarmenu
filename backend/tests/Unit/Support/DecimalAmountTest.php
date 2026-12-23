<?php

namespace Tests\Unit\Support;

use App\Support\DecimalAmount;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class DecimalAmountTest extends TestCase
{
    public function test_it_converts_and_formats_decimal_values_without_float_rounding(): void
    {
        $this->assertSame(1000, DecimalAmount::minorUnits('10'));
        $this->assertSame(1010, DecimalAmount::minorUnits('10.1'));
        $this->assertSame(1001, DecimalAmount::minorUnits('10.01'));
        $this->assertSame('10.01', DecimalAmount::formatMinorUnits(1001));
        $this->assertSame(2011, DecimalAmount::add(1001, 1010));
        $this->assertSame(3030, DecimalAmount::multiply(1010, 3));
    }

    public function test_it_sums_values_exactly_up_to_the_decimal_column_limit(): void
    {
        $this->assertSame(
            '9999999999.99',
            DecimalAmount::sum(['0.01', '10.1', '9999999989.88']),
        );
        $this->assertSame('0.00', DecimalAmount::sum([]));
    }

    public function test_it_rejects_negative_malformed_and_over_precision_amounts(): void
    {
        foreach (['-0.01', '1.001', 'not-money'] as $amount) {
            try {
                DecimalAmount::minorUnits($amount);
                $this->fail("Expected {$amount} to be rejected.");
            } catch (InvalidArgumentException) {
                $this->addToAssertionCount(1);
            }
        }
    }

    public function test_it_rejects_a_sum_larger_than_decimal_twelve_two(): void
    {
        $this->expectException(InvalidArgumentException::class);

        DecimalAmount::sum(['9999999999.99', '0.01']);
    }

    public function test_it_rejects_addition_larger_than_decimal_twelve_two(): void
    {
        $this->expectException(InvalidArgumentException::class);

        DecimalAmount::add(999999999999, 1);
    }

    public function test_it_rejects_multiplication_larger_than_decimal_twelve_two(): void
    {
        $this->expectException(InvalidArgumentException::class);

        DecimalAmount::multiply(999999999999, 2);
    }

    public function test_cart_total_can_exceed_the_persisted_order_amount_without_float_arithmetic(): void
    {
        $cartTotal = DecimalAmount::addCartAmounts(999999999999, 999999999999);

        $this->assertSame(1999999999998, $cartTotal);
        $this->assertSame('19999999999.98', DecimalAmount::formatCartTotalMinorUnits($cartTotal));
    }

    public function test_cart_total_rejects_integer_overflow(): void
    {
        $this->expectException(InvalidArgumentException::class);

        DecimalAmount::addCartAmounts(PHP_INT_MAX, 1);
    }
}
