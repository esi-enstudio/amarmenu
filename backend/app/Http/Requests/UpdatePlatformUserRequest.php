<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePlatformUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->is_super_admin;
    }

    public function rules(): array
    {
        return [
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
            'is_super_admin' => ['sometimes', 'boolean'],
        ];
    }
}
