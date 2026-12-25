<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePlatformUserRequest;
use App\Http\Resources\PlatformUserResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\User;
use App\Support\ApiResponse;
use App\Support\Pagination\CursorPagination;
use App\Support\Realtime\RealtimeAccessRevoker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserAdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $query = User::query()->with(['memberships' => fn ($membershipQuery) => $membershipQuery->orderBy('created_at'), 'memberships.restaurant']);

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $status = trim((string) $request->query('status', ''));
        if (in_array($status, ['active', 'suspended', 'inactive'], true)) {
            $query->where('status', $status);
        }

        $role = trim((string) $request->query('role', ''));
        if ($role === 'super_admin') {
            $query->where('is_super_admin', true);
        } elseif (in_array($role, ['owner', 'manager', 'cashier', 'waiter', 'kitchen'], true)) {
            $query->whereHas('memberships', fn ($membershipQuery) => $membershipQuery->where('role', $role));
        }

        $cursor = CursorPagination::resolveCursor($request, ['name', 'email', 'id']);
        $perPage = CursorPagination::resolvePerPage($request);

        $paginator = $query
            ->orderBy('name')
            ->orderBy('email')
            ->orderBy('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            PlatformUserResource::collection($paginator->items())->resolve(),
            CursorPagination::meta($paginator),
        );
    }

    public function update(
        UpdatePlatformUserRequest $request,
        User $user,
        RealtimeAccessRevoker $accessRevoker,
    ): JsonResponse {
        $this->authorize('managePlatform', Restaurant::class);
        $data = $request->validated();
        $actor = $request->user();

        $changingStatus = array_key_exists('status', $data) && $data['status'] !== $user->status;
        $changingAdmin = array_key_exists('is_super_admin', $data)
            && (bool) $data['is_super_admin'] !== (bool) $user->is_super_admin;

        if ($actor && $actor->id === $user->id && ($changingStatus || $changingAdmin)) {
            return ApiResponse::error('cannot_modify_self', 'You cannot change your own platform access.', 422);
        }

        if (array_key_exists('is_super_admin', $data) && ! $data['is_super_admin'] && $user->is_super_admin) {
            $otherSuperAdmins = User::query()
                ->where('is_super_admin', true)
                ->whereKeyNot($user->id)
                ->count();
            if ($otherSuperAdmins === 0) {
                return ApiResponse::error('last_super_admin', 'At least one platform super admin is required.', 422);
            }
        }

        DB::transaction(function () use ($request, $user, $data, $changingStatus, $accessRevoker): void {
            $before = [
                'status' => $user->status,
                'is_super_admin' => (bool) $user->is_super_admin,
            ];

            $user->fill($data);
            $user->save();

            if ($changingStatus && $user->status === 'suspended') {
                $user->tokens()->delete();
            }

            $auditLog = AuditLog::create([
                'restaurant_id' => null,
                'user_id' => $request->user()?->id,
                'action' => 'user.updated',
                'entity_type' => User::class,
                'entity_id' => $user->id,
                'metadata' => [
                    'before' => $before,
                    'after' => [
                        'status' => $user->status,
                        'is_super_admin' => (bool) $user->is_super_admin,
                    ],
                ],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            if ($changingStatus && $user->status === 'suspended') {
                $accessRevoker->recordUserSuspension($user, $auditLog->id);
            }
        });

        return ApiResponse::success(
            new PlatformUserResource($user->fresh()->load(['memberships.restaurant']))
        );
    }
}
