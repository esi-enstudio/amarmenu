<?php

namespace App\Models;

use App\Enums\MemberRole;
use App\Support\Permissions\Permission;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasUuids, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'is_super_admin',
        'status',
        'last_login_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_super_admin' => 'boolean',
        ];
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(RestaurantMember::class);
    }

    public function restaurants(): BelongsToMany
    {
        return $this->belongsToMany(Restaurant::class, 'restaurant_members')
            ->withPivot(['role', 'status'])
            ->withTimestamps();
    }

    public function activeMembershipFor(Restaurant $restaurant): ?RestaurantMember
    {
        /** @var RestaurantMember|null $membership */
        $membership = $this->memberships()
            ->where('restaurant_id', $restaurant->id)
            ->where('status', 'active')
            ->first();

        return $membership;
    }

    public function hasRestaurantPermission(Restaurant $restaurant, string $permission): bool
    {
        if ($this->is_super_admin) {
            return true;
        }

        $membership = $this->activeMembershipFor($restaurant);
        if (! $membership) {
            return false;
        }

        $role = $membership->role;
        $roleEnum = $role instanceof MemberRole ? $role : MemberRole::from((string) $role);

        return in_array($permission, Permission::forRole($roleEnum), true);
    }
}
