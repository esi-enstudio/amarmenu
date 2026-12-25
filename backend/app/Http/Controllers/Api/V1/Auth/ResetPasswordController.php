<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Enums\MemberStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\AuditLog;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class ResetPasswordController extends Controller
{
    public function __invoke(ResetPasswordRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password', 'password_confirmation', 'token');
        $credentials['email'] = Str::lower(trim((string) ($credentials['email'] ?? '')));

        $status = Password::reset(
            $credentials,
            function (User $user, string $password) use ($request): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();

                $pendingInvitations = RestaurantMember::query()
                    ->where('user_id', $user->id)
                    ->where('password_setup_required', true)
                    ->whereNotNull('invited_at')
                    ->get();
                foreach ($pendingInvitations as $member) {
                    $member->forceFill([
                        'status' => MemberStatus::Active,
                        'invited_at' => null,
                        'invitation_token_hash' => null,
                        'invitation_expires_at' => null,
                        'password_setup_required' => false,
                    ])->save();

                    AuditLog::create([
                        'restaurant_id' => $member->restaurant_id,
                        'user_id' => $user->id,
                        'action' => 'restaurant_member.invitation_accepted',
                        'entity_type' => RestaurantMember::class,
                        'entity_id' => $member->id,
                        'metadata' => ['via' => 'password_setup'],
                        'ip_address' => $request->ip(),
                        'created_at' => now(),
                    ]);
                }

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return ApiResponse::error('invalid_reset_token', 'This password reset link is invalid or expired.', 422);
        }

        return ApiResponse::success(['message' => 'Your password has been reset.']);
    }
}
