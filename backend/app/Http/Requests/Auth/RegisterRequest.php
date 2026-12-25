<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower(trim($this->input('email')))]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! is_string($value)) {
                        return;
                    }
                    $exists = User::query()
                        ->whereRaw('LOWER(email) = ?', [Str::lower(trim($value))])
                        ->exists();
                    if ($exists) {
                        $fail('The email has already been taken.');
                    }
                },
            ],
            'phone' => ['required', 'string', 'digits:11', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'restaurant_name' => ['required', 'string', 'max:255'],
            'restaurant_slug' => ['required', 'string', 'max:255', 'alpha_dash', 'unique:restaurants,slug'],
        ];
    }
}
