<?php

namespace App\Models;

use App\Models\Concerns\InvalidatesCache;
use App\Support\Cache\CacheVersion;
use Database\Factories\SubscriptionPlanFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SubscriptionPlan extends Model
{
    /** @use HasFactory<SubscriptionPlanFactory> */
    use HasFactory, HasUuids, InvalidatesCache;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'price',
        'currency',
        'billing_period',
        'max_products',
        'max_tables',
        'max_staff',
        'max_images_per_product',
        'features',
        'feature_flags',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'max_products' => 'integer',
            'max_tables' => 'integer',
            'max_staff' => 'integer',
            'max_images_per_product' => 'integer',
            'features' => 'array',
            'feature_flags' => 'array',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function restaurants(): HasMany
    {
        return $this->hasMany(Restaurant::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(SubscriptionPayment::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public static function defaultActivePlanId(): ?string
    {
        $planId = CacheVersion::remember(
            'plans',
            'default_active_id',
            static fn (): ?string => static::query()
                ->active()
                ->orderBy('sort_order')
                ->orderBy('name')
                ->value('id'),
        );

        return is_string($planId) ? $planId : null;
    }

    public static function resolveDefaultPlanId(?string $preferredId): ?string
    {
        if (is_string($preferredId) && $preferredId !== '') {
            $isActive = CacheVersion::remember(
                'plans',
                'active_flag:'.$preferredId,
                static fn (): bool => static::query()->active()->whereKey($preferredId)->exists(),
            );

            if ($isActive === true) {
                return $preferredId;
            }
        }

        return static::defaultActivePlanId();
    }

    /**
     * @return array<int, string>
     */
    protected function cacheScopes(): array
    {
        return ['plans', 'plans:image_limits'];
    }
}
