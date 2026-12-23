<?php

namespace App\Http\Requests;

use App\Support\ImageUpload;
use Illuminate\Foundation\Http\FormRequest;

class UpdateRestaurantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string'],
            'logo' => ['sometimes', 'nullable', 'image', 'max:'.ImageUpload::MAX_KILOBYTES],
            'remove_logo' => ['sometimes', 'boolean'],
            'cover' => ['sometimes', 'nullable', 'image', 'max:'.ImageUpload::MAX_KILOBYTES],
            'remove_cover' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ImageUpload::validationMessages($this);
    }
}
