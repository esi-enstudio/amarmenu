<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CartItem extends Model
{
    use HasFactory, HasUuids;

    protected $fillable = [
        'cart_id',
        'menu_product_id',
        'menu_product_variant_id',
        'quantity',
        'special_instructions',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
        ];
    }

    public function cart(): BelongsTo
    {
        return $this->belongsTo(Cart::class);
    }

    public function menuProduct(): BelongsTo
    {
        return $this->belongsTo(MenuProduct::class);
    }

    public function menuProductVariant(): BelongsTo
    {
        return $this->belongsTo(MenuProductVariant::class);
    }
}
