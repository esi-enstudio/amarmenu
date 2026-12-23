<?php

namespace App\Http\Requests;

use App\Models\Restaurant;
use App\Rules\UniqueProductName;
use App\Support\ImageUpload;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMenuProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $restaurant = $this->route('restaurant');
        if (! $restaurant instanceof Restaurant) {
            abort(404);
        }

        return [
            'menu_category_id' => ['required', 'uuid'],
            'name' => ['required', 'string', 'max:255', new UniqueProductName($restaurant)],
            'description' => ['nullable', 'string'],
            'price' => ['exclude_if:is_variable,1,true', 'required', 'numeric', 'min:0'],
            'currency' => ['nullable', 'string', 'size:3', Rule::in([$this->route('restaurant')->currency])],
            'is_variable' => ['sometimes', 'boolean'],
            'variants' => ['required_if:is_variable,1,true', 'array', 'min:2', 'max:50'],
            'variants.*.id' => ['nullable', 'uuid', 'distinct'],
            'variants.*.name' => ['required', 'string', 'max:100', 'distinct'],
            'variants.*.price' => ['required', 'numeric', 'min:0'],
            'is_available' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'image' => ['nullable', 'image', 'max:'.ImageUpload::MAX_KILOBYTES],
            'images' => ['nullable', 'array'],
            'images.*' => ['image', 'max:'.ImageUpload::MAX_KILOBYTES],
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
