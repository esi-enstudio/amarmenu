<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\MembershipResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Notifications\RestaurantInvitation;
use App\Support\ApiResponse;
use App\Support\Pagination\CursorPagination;
use App\Support\Realtime\RealtimeAccessRevoker;
use App\Support\SubscriptionLimitService;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RestaurantMemberController extends Controller
{
    public function __construct(private readonly SubscriptionLimitService $subscriptionLimits) {}

    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [RestaurantMember::class, $restaurant]);

        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $perPage = CursorPagination::resolvePerPage($request);

        $members = $restaurant->members()
            ->with(['user', 'restaurant'])
            ->orderBy('created_at')
            ->orderBy('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            MembershipResource::collection($members->items())->resolve(),
            CursorPagination::meta($members),
        );
    }

    public function summary(Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [RestaurantMember::class, $restaurant]);

        $members = RestaurantMember::query()->where('restaurant_id', $restaurant->id);

        return ApiResponse::success([
            'total_members' => (clone $members)->count(),
            'active_members' => (clone $members)->where('status', MemberStatus::Active->value)->count(),
        ]);
    }

    public function store(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('create', [RestaurantMember::class, $restaurant]);

        $data = $request->validate([
            'email' => ['required', 'email'],
            'name' => ['nullable', 'string', 'max:255'],
            'role' => ['required', Rule::enum(MemberRole::class)],
            'status' => ['nullable', Rule::enum(MemberStatus::class)],
        ]);

        if (MemberRole::from($data['role']) === MemberRole::Owner
            && ! $this->canManageOwnerRole($request->user(), $restaurant)
        ) {
            return ApiResponse::error('forbidden', 'Only restaurant owners can assign or change the owner role.', 403);
        }

        $email = Str::lower(trim($data['email']));
        $user = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();

        if ($user && RestaurantMember::query()->where('restaurant_id', $restaurant->id)->where('user_id', $user->id)->exists()) {
            return ApiResponse::error('member_exists', 'User is already a member of this restaurant.', 422, 'email');
        }

        $member = DB::transaction(function () use ($request, $restaurant, $user, $data, $email): RestaurantMember {
            $role = MemberRole::from($data['role']);

            if ($role !== MemberRole::Owner) {
                $this->subscriptionLimits->ensureCanCreateStaff($restaurant);
            }

            $accountCreated = false;
            if (! $user) {
                $name = trim((string) ($data['name'] ?? ''));
                if ($name === '') {
                    $name = (string) Str::of(Str::before($email, '@'))
                        ->replaceMatches('/[._-]+/', ' ')
                        ->title();
                }

                $user = User::create([
                    'name' => $name,
                    'email' => $email,
                    'password' => Str::random(64),
                    'status' => 'active',
                ]);
                $accountCreated = true;
            }

            $invitationToken = $accountCreated ? null : Str::random(64);
            $member = RestaurantMember::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $user->id,
                'role' => $role,
                'status' => MemberStatus::Inactive,
                'invited_at' => now(),
                'invitation_expires_at' => $accountCreated ? null : now()->addDays(7),
                'password_setup_required' => $accountCreated,
            ]);
            if ($invitationToken !== null) {
                $member->forceFill(['invitation_token_hash' => hash('sha256', $invitationToken)])->save();
            }

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_member.invited',
                'entity_type' => RestaurantMember::class,
                'entity_id' => $member->id,
                'metadata' => ['member_user_id' => $user->id, 'role' => $role->value],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            if ($accountCreated) {
                $status = Password::sendResetLink(['email' => $email]);
                if ($status !== Password::RESET_LINK_SENT) {
                    throw new \RuntimeException('Could not send the new staff member a password setup link.');
                }
            } elseif ($invitationToken !== null) {
                $user->notify(new RestaurantInvitation($restaurant, $invitationToken));
            }

            return $member;
        });

        return ApiResponse::success(
            new MembershipResource($member->load(['user', 'restaurant'])),
            null,
            201,
        );
    }

    public function update(
        Request $request,
        Restaurant $restaurant,
        string $member,
        RealtimeAccessRevoker $accessRevoker,
    ): JsonResponse {
        $memberModel = RestaurantMember::query()->where('restaurant_id', $restaurant->id)->where('id', $member)->first();
        if (! $memberModel) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        $this->authorize('update', $memberModel);

        if ($this->roleValue($memberModel->role) === MemberRole::Owner->value
            && ! $this->canManageOwnerRole($request->user(), $restaurant)
        ) {
            return ApiResponse::error('forbidden', 'Only restaurant owners can assign or change the owner role.', 403);
        }

        $data = $request->validate([
            'role' => ['sometimes', Rule::enum(MemberRole::class)],
            'status' => ['sometimes', Rule::enum(MemberStatus::class)],
        ]);

        if (($data['role'] ?? null) === MemberRole::Owner->value
            && ! $this->canManageOwnerRole($request->user(), $restaurant)
        ) {
            return ApiResponse::error('forbidden', 'Only restaurant owners can assign or change the owner role.', 403);
        }

        if ($memberModel->invited_at !== null
            && ($data['status'] ?? null) === MemberStatus::Active->value
        ) {
            return ApiResponse::error('invitation_pending', 'The invited user must accept the invitation before access is activated.', 422, 'status');
        }

        DB::transaction(function () use ($request, $restaurant, $memberModel, $data, $accessRevoker): void {
            Restaurant::query()->whereKey($restaurant->id)->lockForUpdate()->first();
            $lockedMember = RestaurantMember::query()->whereKey($memberModel->id)->firstOrFail();

            $currentRole = $lockedMember->role instanceof MemberRole ? $lockedMember->role->value : (string) $lockedMember->role;
            $currentStatus = $lockedMember->status instanceof MemberStatus ? $lockedMember->status->value : (string) $lockedMember->status;
            $isPendingInvitation = $lockedMember->invited_at !== null;
            $shouldGuardStaffActivation = false;

            if (isset($data['role']) || isset($data['status'])) {
                $nextRole = $data['role'] ?? $currentRole;
                $nextStatus = $data['status'] ?? $currentStatus;
                $this->guardLastOwner($restaurant, $lockedMember, $nextRole, $nextStatus);

                $wasCountableActive = $currentStatus === MemberStatus::Active->value && $currentRole !== MemberRole::Owner->value;
                $nextCountableActive = $nextStatus === MemberStatus::Active->value && $nextRole !== MemberRole::Owner->value;
                $shouldGuardStaffActivation = ! $wasCountableActive && $nextCountableActive;
            }

            $accessChanged = ! $isPendingInvitation && (
                (array_key_exists('role', $data) && $data['role'] !== $currentRole)
                || (
                    array_key_exists('status', $data)
                    && $data['status'] === MemberStatus::Inactive->value
                    && $currentStatus !== MemberStatus::Inactive->value
                )
            );

            if ($shouldGuardStaffActivation) {
                $this->subscriptionLimits->ensureCanActivateStaff($restaurant, $lockedMember->id);
            }

            $lockedMember->fill($data);
            $lockedMember->save();

            $auditLog = AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_member.updated',
                'entity_type' => RestaurantMember::class,
                'entity_id' => $lockedMember->id,
                'metadata' => $data,
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            if ($accessChanged) {
                $accessRevoker->recordMembershipRevocation($lockedMember, $auditLog->id);
            }
        });

        return ApiResponse::success(new MembershipResource($memberModel->fresh()->load(['user', 'restaurant'])));
    }

    public function destroy(
        Request $request,
        Restaurant $restaurant,
        string $member,
        RealtimeAccessRevoker $accessRevoker,
    ): JsonResponse {
        $memberModel = RestaurantMember::query()->where('restaurant_id', $restaurant->id)->where('id', $member)->first();
        if (! $memberModel) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        $this->authorize('delete', $memberModel);

        if ($this->roleValue($memberModel->role) === MemberRole::Owner->value
            && ! $this->canManageOwnerRole($request->user(), $restaurant)
        ) {
            return ApiResponse::error('forbidden', 'Only restaurant owners can assign or change the owner role.', 403);
        }

        DB::transaction(function () use ($request, $restaurant, $memberModel, $accessRevoker): void {
            Restaurant::query()->whereKey($restaurant->id)->lockForUpdate()->first();
            $lockedMember = RestaurantMember::query()->whereKey($memberModel->id)->first();
            if ($lockedMember === null) {
                return;
            }

            $this->guardLastOwner($restaurant, $lockedMember, 'removed', 'inactive', true);
            $id = $lockedMember->id;
            $lockedMember->delete();

            $auditLog = AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_member.deleted',
                'entity_type' => RestaurantMember::class,
                'entity_id' => $id,
                'metadata' => null,
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            $accessRevoker->recordMembershipRevocation($lockedMember, $auditLog->id);
        });

        return ApiResponse::success(['deleted' => true]);
    }

    private function roleValue(MemberRole|string $role): string
    {
        return $role instanceof MemberRole ? $role->value : $role;
    }

    private function canManageOwnerRole(?User $user, Restaurant $restaurant): bool
    {
        if (! $user instanceof User) {
            return false;
        }

        if ($user->is_super_admin) {
            return true;
        }

        $membership = $user->activeMembershipFor($restaurant);

        return $membership !== null
            && $this->roleValue($membership->role) === MemberRole::Owner->value;
    }

    private function guardLastOwner(Restaurant $restaurant, RestaurantMember $member, string $nextRole, string $nextStatus, bool $removing = false): void
    {
        $currentRole = $member->role instanceof MemberRole ? $member->role->value : (string) $member->role;
        $currentStatus = $member->status instanceof MemberStatus ? $member->status->value : (string) $member->status;
        $wasActiveOwner = $currentRole === MemberRole::Owner->value && $currentStatus === MemberStatus::Active->value;
        $remainsActiveOwner = ! $removing && $nextRole === MemberRole::Owner->value && $nextStatus === MemberStatus::Active->value;

        if (! $wasActiveOwner || $remainsActiveOwner) {
            return;
        }

        $activeOwners = RestaurantMember::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('role', MemberRole::Owner->value)
            ->where('status', MemberStatus::Active->value)
            ->count();

        if ($activeOwners <= 1) {
            throw new HttpResponseException(
                ApiResponse::error('last_owner', 'Restaurant must have at least one active owner.', 422)
            );
        }
    }
}
