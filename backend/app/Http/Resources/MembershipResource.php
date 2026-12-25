<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MembershipResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $role = $this->role;
        $roleValue = is_object($role) && property_exists($role, 'value') ? $role->value : $role;
        $status = $this->status;
        $statusValue = is_object($status) && property_exists($status, 'value') ? $status->value : $status;

        $invitationPending = $this->invited_at !== null;

        return [
            'id' => $this->id,
            'restaurant_id' => $this->restaurant_id,
            'role' => $roleValue,
            'status' => $statusValue,
            'invitation_pending' => $invitationPending,
            'restaurant' => $this->whenLoaded('restaurant', fn () => new RestaurantResource($this->restaurant)),
            'user' => $this->whenLoaded('user', fn () => $invitationPending
                ? [
                    'id' => $this->user->id,
                    'email' => $this->user->email,
                ]
                : [
                    'id' => $this->user->id,
                    'name' => $this->user->name,
                    'email' => $this->user->email,
                    'phone' => $this->user->phone,
                ]),
        ];
    }
}
