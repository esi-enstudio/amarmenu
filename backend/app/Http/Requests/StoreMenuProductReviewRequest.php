<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreMenuProductReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'reviewer_name' => ['nullable', 'string', 'max:120'],
            'rating' => ['required', 'numeric', 'min:1', 'max:5', 'multiple_of:0.5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
