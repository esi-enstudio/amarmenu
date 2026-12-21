<?php

namespace App\Http\Resources;

use App\Enums\MemberRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PlatformUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'is_super_admin' => (bool) $this->is_super_admin,
            'status' => $this->status,
            'last_login_at' => $this->last_login_at,
            'created_at' => $this->created_at,
            'memberships' => $this->whenLoaded('memberships', fn () => $this->memberships->map(function ($membership) {
                $role = $membership->role;
                $roleValue = $role instanceof MemberRole ? $role->value : $role;
                $status = $membership->status;
                $statusValue = is_object($status) && property_exists($status, 'value') ? $status->value : $status;

                return [
                    'id' => $membership->id,
                    'restaurant_id' => $membership->restaurant_id,
                    'role' => $roleValue,
                    'status' => $statusValue,
                    'restaurant' => $membership->restaurant ? [
                        'id' => $membership->restaurant->id,
                        'name' => $membership->restaurant->name,
                        'slug' => $membership->restaurant->slug,
                    ] : null,
                ];
            })->values()),
        ];
    }
}
