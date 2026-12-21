<?php

namespace App\Http\Resources;

use App\Enums\SubscriptionPaymentStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SubscriptionPaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $status = $this->status;
        $statusValue = $status instanceof SubscriptionPaymentStatus ? $status->value : $status;

        return [
            'id' => $this->id,
            'restaurant_id' => $this->restaurant_id,
            'subscription_plan_id' => $this->subscription_plan_id,
            'method' => $this->method,
            'transaction_id' => $this->transaction_id,
            'sender_reference' => $this->sender_reference,
            'amount' => $this->amount,
            'currency' => $this->currency,
            'status' => $statusValue,
            'notes' => $this->notes,
            'review_notes' => $this->review_notes,
            'reviewed_by' => $this->reviewed_by,
            'reviewed_at' => $this->reviewed_at,
            'rejection_reason' => $this->rejection_reason,
            'restaurant' => $this->whenLoaded('restaurant', fn () => $this->restaurant ? [
                'id' => $this->restaurant->id,
                'name' => $this->restaurant->name,
                'slug' => $this->restaurant->slug,
            ] : null),
            'plan' => $this->whenLoaded('plan', fn () => $this->plan ? new SubscriptionPlanResource($this->plan) : null),
            'reviewer' => $this->whenLoaded('reviewer', fn () => $this->reviewer ? [
                'id' => $this->reviewer->id,
                'name' => $this->reviewer->name,
                'email' => $this->reviewer->email,
            ] : null),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
