<?php

namespace App\Models\Concerns;

use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;

trait BelongsToRestaurant
{
    public function scopeForRestaurant(Builder $query, string $restaurantId): Builder
    {
        return $query->where($this->getTable().'.restaurant_id', $restaurantId);
    }

    protected static function bootBelongsToRestaurant(): void
    {
        static::addGlobalScope('restaurant', function (Builder $builder): void {
            $restaurantId = app()->bound(TenantContext::class)
                ? app(TenantContext::class)->restaurantId
                : null;

            if (is_string($restaurantId) && $restaurantId !== '') {
                $builder->where($builder->getModel()->getTable().'.restaurant_id', $restaurantId);
            }
        });
    }
}
