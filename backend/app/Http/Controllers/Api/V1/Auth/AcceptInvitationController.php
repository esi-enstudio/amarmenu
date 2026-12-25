<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\MembershipResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Support\ApiResponse;
use App\Support\SubscriptionLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AcceptInvitationController extends Controller
{
    public function __invoke(Request $request, SubscriptionLimitService $subscriptionLimits): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:128'],
        ]);

        $user = $request->user();
        $member = RestaurantMember::query()
            ->where('user_id', $user?->id)
            ->where('invitation_token_hash', hash('sha256', $data['token']))
            ->whereNotNull('invited_at')
            ->first();

        if (
            $member === null
            || $member->invitation_expires_at === null
            || $member->invitation_expires_at->isPast()
        ) {
            return ApiResponse::error('invalid_invitation', 'This invitation is invalid or has expired.', 422);
        }

        $restaurant = Restaurant::query()->find($member->restaurant_id);
        if (
            $restaurant === null
            || in_array($restaurant->status, [RestaurantStatus::Suspended, RestaurantStatus::Rejected], true)
        ) {
            return ApiResponse::error('restaurant_unavailable', 'This restaurant is not available.', 403);
        }

        $accepted = DB::transaction(function () use ($request, $member, $restaurant, $subscriptionLimits): ?RestaurantMember {
            Restaurant::query()->whereKey($restaurant->id)->lockForUpdate()->first();
            $lockedMember = RestaurantMember::query()->whereKey($member->id)->first();
            if ($lockedMember === null || $lockedMember->invited_at === null || $lockedMember->invitation_token_hash === null) {
                return null;
            }

            if ($lockedMember->role->value !== 'owner') {
                $subscriptionLimits->ensureCanActivateStaff($restaurant, $lockedMember->id);
            }

            $lockedMember->forceFill([
                'status' => MemberStatus::Active,
                'invited_at' => null,
                'invitation_token_hash' => null,
                'invitation_expires_at' => null,
                'password_setup_required' => false,
            ]);
            $lockedMember->save();

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_member.invitation_accepted',
                'entity_type' => RestaurantMember::class,
                'entity_id' => $lockedMember->id,
                'metadata' => ['role' => $lockedMember->role->value],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            return $lockedMember;
        });

        if ($accepted === null) {
            return ApiResponse::error('invalid_invitation', 'This invitation is invalid or has expired.', 422);
        }

        return ApiResponse::success(
            new MembershipResource($accepted->fresh()->load(['user', 'restaurant'])),
        );
    }
}
