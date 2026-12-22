<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PlatformSettingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'bkash_number' => $this->bkash_number,
            'nagad_number' => $this->nagad_number,
            'bank_name' => $this->bank_name,
            'bank_account_name' => $this->bank_account_name,
            'bank_account_number' => $this->bank_account_number,
            'bank_branch' => $this->bank_branch,
            'routing_number' => $this->routing_number,
            'payment_instructions' => $this->payment_instructions,
            'require_manual_approval' => (bool) $this->require_manual_approval,
            'default_subscription_plan_id' => $this->default_subscription_plan_id,
            'default_currency' => $this->default_currency,
            'default_timezone' => $this->default_timezone,
            'support_email' => $this->support_email,
        ];
    }
}
