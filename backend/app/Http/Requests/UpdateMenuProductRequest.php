<?php

namespace App\Http\Requests;

use App\Models\MenuProduct;
use App\Models\Restaurant;
use App\Rules\UniqueProductName;
use App\Support\ImageUpload;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMenuProductRequest extends FormRequest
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
        $product = $this->route('product');

        return [
            'menu_category_id' => ['sometimes', 'required', 'uuid'],
            'name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                new UniqueProductName($restaurant, $product instanceof MenuProduct ? $product : null),
            ],
            'description' => ['sometimes', 'nullable', 'string'],
            'price' => ['exclude_if:is_variable,1,true', 'sometimes', 'required', 'numeric', 'min:0'],
            'currency' => [
                'sometimes',
                'nullable',
                'string',
                'size:3',
                Rule::in([$this->route('restaurant')->currency]),
            ],
            'is_variable' => ['sometimes', 'boolean'],
            'variants' => ['required_if:is_variable,1,true', 'array', 'min:2', 'max:50'],
            'variants.*.id' => ['nullable', 'uuid', 'distinct'],
            'variants.*.name' => ['required', 'string', 'max:100', 'distinct'],
            'variants.*.price' => ['required', 'numeric', 'min:0'],
            'is_available' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'image' => ['sometimes', 'nullable', 'image', 'max:'.ImageUpload::MAX_KILOBYTES],
            'remove_image' => ['sometimes', 'boolean'],
            'images' => ['sometimes', 'array'],
            'images.*' => ['image', 'max:'.ImageUpload::MAX_KILOBYTES],
            'remove_images' => ['sometimes', 'array'],
            'remove_images.*' => ['uuid'],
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
