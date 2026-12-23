<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class LoginController extends Controller
{
    public function __invoke(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();
        $identifier = trim((string) ($data['username'] ?? $data['email'] ?? ''));
        $key = Str::lower($identifier).'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, 5)) {
            return ApiResponse::error('too_many_requests', 'Too many login attempts. Please try again later.', 429);
        }

        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [Str::lower($identifier)])
            ->orWhere('phone', $identifier)
            ->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            RateLimiter::hit($key, 60);

            return ApiResponse::error('invalid_credentials', 'The provided credentials are incorrect.', 401);
        }

        if ($user->status === 'suspended') {
            return ApiResponse::error('account_suspended', 'Your account has been suspended.', 403);
        }

        if ($user->status !== 'active') {
            return ApiResponse::error('account_inactive', 'Your account is not active.', 403);
        }

        RateLimiter::clear($key);
        $user->last_login_at = now();
        $user->save();
        $token = $user->createToken('bff')->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'token' => $token,
        ]);
    }
}
