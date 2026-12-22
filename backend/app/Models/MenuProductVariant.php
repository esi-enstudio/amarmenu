<?php

namespace App\Models;

use Database\Factories\MenuProductVariantFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MenuProductVariant extends Model
{
    /** @use HasFactory<MenuProductVariantFactory> */
    use HasFactory, HasUuids;

    protected $fillable = [
        'menu_product_id',
        'name',
        'price',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'sort_order' => 'integer',
        ];
    }

    public function menuProduct(): BelongsTo
    {
        return $this->belongsTo(MenuProduct::class);
    }
}
