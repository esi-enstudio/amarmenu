<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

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
            'payment_instructions',
        ] as $field) {
            if (! $this->has($field)) {
                continue;
            }

            $value = $this->input($field);
            if (is_string($value)) {
                $trimmed = trim($value);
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
            'payment_instructions' => ['sometimes', 'nullable', 'string', 'max:2000'],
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
        ];
    }
}
