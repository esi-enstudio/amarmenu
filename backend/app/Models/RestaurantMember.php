<?php

namespace App\Models;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Models\Concerns\BelongsToRestaurant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RestaurantMember extends Model
{
    use BelongsToRestaurant, HasFactory, HasUuids;

    protected $fillable = [
        'restaurant_id',
        'user_id',
        'role',
        'status',
        'invited_at',
        'invitation_expires_at',
        'password_setup_required',
    ];

    protected function casts(): array
    {
        return [
            'role' => MemberRole::class,
            'status' => MemberStatus::class,
            'invited_at' => 'datetime',
            'invitation_expires_at' => 'datetime',
            'password_setup_required' => 'boolean',
        ];
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
