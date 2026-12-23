<?php

namespace App\Http\Requests;

use App\Support\PlanFeatures;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSubscriptionPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->is_super_admin;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'alpha_dash', 'unique:subscription_plans,slug'],
            'description' => ['nullable', 'string', 'max:2000'],
            'price' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'currency' => ['nullable', 'string', 'size:3'],
            'billing_period' => ['nullable', Rule::in(['monthly', 'yearly', 'one_time'])],
            'max_products' => ['nullable', 'integer', 'min:0'],
            'max_tables' => ['nullable', 'integer', 'min:0'],
            'max_staff' => ['nullable', 'integer', 'min:0'],
            'max_images_per_product' => ['sometimes', 'integer', 'min:1', 'max:2147483647'],
            'features' => ['nullable', 'array'],
            'features.*' => ['string', 'max:255'],
            'feature_flags' => ['sometimes', 'nullable', 'array:'.implode(',', PlanFeatures::keys())],
            'feature_flags.*' => ['boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
