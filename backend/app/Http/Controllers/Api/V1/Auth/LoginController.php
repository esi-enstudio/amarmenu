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
        $identifier = Str::lower(trim((string) ($data['username'] ?? $data['email'] ?? '')));
        $key = $identifier.'|'.$request->ip();
        $accountKey = 'login-account:'.hash('sha256', $identifier);

        if (RateLimiter::tooManyAttempts($key, 5) || RateLimiter::tooManyAttempts($accountKey, 10)) {
            return ApiResponse::error('too_many_requests', 'Too many login attempts. Please try again later.', 429);
        }

        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [$identifier])
            ->orWhere('phone', $identifier)
            ->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            RateLimiter::hit($key, 60);
            RateLimiter::hit($accountKey, 60);

            return ApiResponse::error('invalid_credentials', 'The provided credentials are incorrect.', 401);
        }

        if ($user->status === 'suspended') {
            return ApiResponse::error('account_suspended', 'Your account has been suspended.', 403);
        }

        if ($user->status !== 'active') {
            return ApiResponse::error('account_inactive', 'Your account is not active.', 403);
        }

        RateLimiter::clear($key);
        RateLimiter::clear($accountKey);
        $user->last_login_at = now();
        $user->save();
        $token = $user->createToken('bff')->plainTextToken;

        return ApiResponse::success([
            'user' => new UserResource($user),
            'token' => $token,
        ]);
    }
}
