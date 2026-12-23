<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RestaurantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $status = $this->status;
        $statusValue = is_object($status) && property_exists($status, 'value') ? $status->value : $status;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'logo_path' => $this->logo_path,
            'cover_path' => $this->cover_path,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'status' => $statusValue,
            'timezone' => $this->timezone,
            'currency' => $this->currency,
            'subscription_plan_id' => $this->subscription_plan_id,
            'subscription_expires_at' => $this->subscription_expires_at,
            'subscription_plan' => $this->whenLoaded('subscriptionPlan', fn () => $this->subscriptionPlan ? new SubscriptionPlanResource($this->subscriptionPlan) : null),
            'approved_at' => $this->approved_at,
            'created_at' => $this->created_at,
        ];
    }
}
