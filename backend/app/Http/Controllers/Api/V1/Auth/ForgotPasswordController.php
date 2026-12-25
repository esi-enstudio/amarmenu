<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class ForgotPasswordController extends Controller
{
    public function __invoke(ForgotPasswordRequest $request): JsonResponse
    {
        Password::sendResetLink([
            'email' => Str::lower(trim((string) $request->input('email'))),
        ]);

        // Always return the same generic success to avoid account enumeration.
        return ApiResponse::success([
            'message' => 'If the email exists, a reset link has been sent.',
        ]);
    }
}
