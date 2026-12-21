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
            'amount' => ['required', 'numeric', 'min:1', 'max:99999999'],
            'transaction_id' => ['required', 'string', 'max:255', 'unique:subscription_payments,transaction_id'],
            'sender_reference' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
