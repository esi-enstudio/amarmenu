<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $user = $this->user();

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'string',
                'email',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail) use ($user): void {
                    if (! is_string($value) || ! $user) {
                        return;
                    }
                    $exists = User::query()
                        ->whereRaw('LOWER(email) = ?', [Str::lower(trim($value))])
                        ->whereKeyNot($user->id)
                        ->exists();
                    if ($exists) {
                        $fail('The email has already been taken.');
                    }
                },
            ],
            'phone' => [
                'sometimes',
                'nullable',
                'string',
                'digits:11',
                function (string $attribute, mixed $value, \Closure $fail) use ($user): void {
                    if (! is_string($value) || $value === '' || ! $user) {
                        return;
                    }
                    $exists = User::query()
                        ->where('phone', $value)
                        ->whereKeyNot($user->id)
                        ->exists();
                    if ($exists) {
                        $fail('The phone has already been taken.');
                    }
                },
            ],
        ];
    }
}
