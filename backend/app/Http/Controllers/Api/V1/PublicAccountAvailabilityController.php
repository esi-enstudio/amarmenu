<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PublicAccountAvailabilityController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['nullable', 'required_without:phone', 'string', 'email', 'max:255'],
            'phone' => ['nullable', 'required_without:email', 'string', 'max:30'],
        ]);

        $email = isset($data['email']) ? Str::lower(trim((string) $data['email'])) : '';
        $phone = isset($data['phone']) ? trim((string) $data['phone']) : '';

        return ApiResponse::success([
            'email_available' => $email === '' ? null : ! User::query()->whereRaw('LOWER(email) = ?', [$email])->exists(),
            'phone_available' => $phone === '' ? null : ! User::query()->where('phone', $phone)->exists(),
        ]);
    }
}
