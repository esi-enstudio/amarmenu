<?php

namespace App\Models;

use App\Enums\RestaurantTableStatus;
use App\Models\Concerns\BelongsToRestaurant;
use App\Models\Concerns\InvalidatesCache;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RestaurantTable extends Model
{
    use BelongsToRestaurant, HasFactory, HasUuids, InvalidatesCache;

    protected $fillable = [
        'restaurant_id',
        'name',
        'code',
        'is_active',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'status' => RestaurantTableStatus::class,
        ];
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function bills(): HasMany
    {
        return $this->hasMany(TableBill::class);
    }

    /**
     * @return array<int, string>
     */
    protected function cacheScopes(): array
    {
        return ["restaurant:{$this->restaurant_id}:content", 'tables'];
    }
}
