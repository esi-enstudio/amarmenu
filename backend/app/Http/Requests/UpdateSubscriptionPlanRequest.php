<?php

namespace App\Http\Requests;

use App\Support\PlanFeatures;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSubscriptionPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->is_super_admin;
    }

    public function rules(): array
    {
        $plan = $this->route('plan');
        $planId = is_object($plan) ? $plan->id : $plan;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['sometimes', 'required', 'string', 'max:255', 'alpha_dash', Rule::unique('subscription_plans', 'slug')->ignore($planId)],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:99999999'],
            'currency' => ['sometimes', 'required', 'string', 'size:3'],
            'billing_period' => ['sometimes', 'required', Rule::in(['monthly', 'yearly', 'one_time'])],
            'max_products' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'max_tables' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'max_staff' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'max_images_per_product' => ['sometimes', 'integer', 'min:1', 'max:2147483647'],
            'features' => ['sometimes', 'nullable', 'array'],
            'features.*' => ['string', 'max:255'],
            'feature_flags' => ['sometimes', 'nullable', 'array:'.implode(',', PlanFeatures::keys())],
            'feature_flags.*' => ['boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ];
    }
}
