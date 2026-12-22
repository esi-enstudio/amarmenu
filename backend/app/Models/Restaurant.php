<?php

namespace App\Models;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Models\Concerns\InvalidatesCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Restaurant extends Model
{
    use HasFactory, HasUuids, InvalidatesCache, SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'logo_path',
        'cover_path',
        'phone',
        'email',
        'address',
        'status',
        'timezone',
        'currency',
        'subscription_plan_id',
        'subscription_expires_at',
        'approved_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => RestaurantStatus::class,
            'approved_at' => 'datetime',
            'subscription_expires_at' => 'datetime',
        ];
    }

    public function members(): HasMany
    {
        return $this->hasMany(RestaurantMember::class);
    }

    public function activeOwners(): HasMany
    {
        return $this->members()
            ->where('role', MemberRole::Owner->value)
            ->where('status', MemberStatus::Active->value);
    }

    public function subscriptionPlan(): BelongsTo
    {
        return $this->belongsTo(SubscriptionPlan::class, 'subscription_plan_id');
    }

    public function subscriptionPayments(): HasMany
    {
        return $this->hasMany(SubscriptionPayment::class);
    }

    /**
     * @return array<int, string>
     */
    protected function cacheScopes(): array
    {
        return [
            "restaurant:{$this->id}:content",
            "restaurant:{$this->id}:subscription",
            'restaurant-slugs',
            'tables',
            'plans',
            'plans:image_limits',
        ];
    }

    public static function generateUniqueSlug(string $name, ?string $preferred = null): string
    {
        $preferred = $preferred !== null ? trim($preferred) : '';
        $base = $preferred !== '' ? $preferred : Str::slug($name);
        if ($base === '') {
            $base = 'restaurant';
        }

        $slug = $base;
        $counter = 2;
        while (self::withTrashed()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', RestaurantStatus::Active->value);
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', RestaurantStatus::Pending->value);
    }
}
