<?php

namespace App\Rules;

use App\Models\MenuProduct;
use App\Models\Restaurant;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class UniqueProductName implements ValidationRule
{
    public function __construct(
        private readonly Restaurant $restaurant,
        private readonly ?MenuProduct $ignore = null,
    ) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $normalized = mb_strtolower(trim($value));
        if ($normalized === '') {
            return;
        }

        $query = MenuProduct::query()
            ->where('restaurant_id', $this->restaurant->id)
            ->whereRaw('LOWER(name) = ?', [$normalized]);

        if ($this->ignore instanceof MenuProduct) {
            $query->whereKeyNot($this->ignore->id);
        }

        if ($query->exists()) {
            $fail('A product with this name already exists.');
        }
    }
}
