<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSubscriptionPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'subscription_plan_id' => [
                'required',
                Rule::exists('subscription_plans', 'id')->where('is_active', true),
            ],
            'method' => ['required', Rule::in(['bkash', 'nagad', 'bank_transfer'])],
            'amount' => ['required', 'numeric', 'decimal:0,2', 'min:1', 'max:99999999'],
            'transaction_id' => ['required', 'string', 'max:255', 'unique:subscription_payments,transaction_id'],
            'sender_reference' => ['required', 'string', 'digits:11'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sender_reference.required' => 'Sender number is required.',
            'sender_reference.digits' => 'Sender number must be exactly 11 digits.',
        ];
    }
}
