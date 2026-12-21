<?php

namespace App\Models;

use App\Enums\RestaurantStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Restaurant extends Model
{
    use HasFactory, HasUuids, SoftDeletes;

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

    public function subscriptionPlan(): BelongsTo
    {
        return $this->belongsTo(SubscriptionPlan::class, 'subscription_plan_id');
    }

    public function subscriptionPayments(): HasMany
    {
        return $this->hasMany(SubscriptionPayment::class);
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
