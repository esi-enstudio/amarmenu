<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePlatformSettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->is_super_admin;
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        foreach ([
            'bkash_number',
            'nagad_number',
            'bank_name',
            'bank_account_name',
            'bank_account_number',
            'bank_branch',
            'routing_number',
            'payment_instructions',
            'default_subscription_plan_id',
            'default_currency',
            'default_timezone',
            'support_email',
        ] as $field) {
            if (! $this->has($field)) {
                continue;
            }

            $value = $this->input($field);
            if (is_string($value)) {
                $trimmed = trim($value);
                if ($field === 'default_currency' && $trimmed !== '') {
                    $trimmed = strtoupper($trimmed);
                }
                $normalized[$field] = $trimmed === '' ? null : $trimmed;
            }
        }

        $this->merge($normalized);
    }

    public function rules(): array
    {
        return [
            'bkash_number' => ['sometimes', 'nullable', 'string', 'digits:11'],
            'nagad_number' => ['sometimes', 'nullable', 'string', 'digits:11'],
            'bank_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bank_account_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bank_account_number' => ['sometimes', 'nullable', 'string', 'max:64'],
            'bank_branch' => ['sometimes', 'nullable', 'string', 'max:255'],
            'routing_number' => ['sometimes', 'nullable', 'string', 'regex:/^[0-9]+$/', 'max:64'],
            'payment_instructions' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'require_manual_approval' => ['sometimes', 'boolean'],
            'default_subscription_plan_id' => [
                'sometimes',
                'nullable',
                'uuid',
                Rule::exists('subscription_plans', 'id'),
            ],
            'default_currency' => ['sometimes', 'required', 'string', 'size:3', 'alpha'],
            'default_timezone' => ['sometimes', 'required', 'string', 'timezone', 'max:255'],
            'support_email' => ['sometimes', 'nullable', 'email', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'bkash_number.digits' => 'bKash number must be exactly 11 digits.',
            'nagad_number.digits' => 'Nagad number must be exactly 11 digits.',
            'default_subscription_plan_id.exists' => 'Selected default trial plan is not available.',
            'default_currency.size' => 'Default currency must be a 3-letter code.',
            'default_currency.alpha' => 'Default currency must be a 3-letter code.',
            'default_timezone.timezone' => 'Default timezone must be a valid timezone.',
            'support_email.email' => 'Support email must be a valid email address.',
        ];
    }
}
