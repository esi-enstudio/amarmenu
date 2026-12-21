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

        return [
            'id' => $this->id,
            'restaurant_id' => $this->restaurant_id,
            'role' => $roleValue,
            'status' => $statusValue,
            'restaurant' => $this->whenLoaded('restaurant', fn () => new RestaurantResource($this->restaurant)),
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'phone' => $this->user->phone,
            ]),
        ];
    }
}
