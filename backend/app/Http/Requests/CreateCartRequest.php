<?php

namespace App\Http\Requests;

use App\Enums\FulfillmentType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateCartRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'fulfillment_type' => ['required', Rule::enum(FulfillmentType::class)],
            'table_code' => [
                'required_if:fulfillment_type,dine_in',
                'prohibited_unless:fulfillment_type,dine_in',
                'string',
                'max:8',
            ],
        ];
    }
}
