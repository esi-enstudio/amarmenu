<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KitchenStation extends Model
{
    use HasUuids;

    protected $fillable = ['restaurant_id', 'name', 'is_general', 'is_active'];

    protected function casts(): array
    {
        return ['is_general' => 'boolean', 'is_active' => 'boolean'];
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function menuProducts(): BelongsToMany
    {
        return $this->belongsToMany(MenuProduct::class, 'menu_product_kitchen_station')->withTimestamps();
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(KitchenTask::class);
    }
}
