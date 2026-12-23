<?php

namespace App\Models;

use App\Models\Concerns\BelongsToRestaurant;
use App\Models\Concerns\InvalidatesCache;
use Database\Factories\MenuProductReviewFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MenuProductReview extends Model
{
    /** @use HasFactory<MenuProductReviewFactory> */
    use BelongsToRestaurant, HasFactory, HasUuids, InvalidatesCache;

    protected $fillable = [
        'restaurant_id',
        'menu_product_id',
        'reviewer_name',
        'rating',
        'comment',
    ];

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
        ];
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(MenuProduct::class, 'menu_product_id');
    }

    /**
     * @return array<int, string>
     */
    protected function cacheScopes(): array
    {
        return ["restaurant:{$this->restaurant_id}:content"];
    }
}
