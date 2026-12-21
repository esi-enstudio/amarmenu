<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $query = AuditLog::query()
            ->with(['user', 'restaurant'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $action = trim((string) $request->query('action', ''));
        if ($action !== '') {
            $query->where('action', $action);
        }

        $restaurantId = trim((string) $request->query('restaurant_id', ''));
        if ($restaurantId !== '') {
            $query->where('restaurant_id', $restaurantId);
        }

        $userId = trim((string) $request->query('user_id', ''));
        if ($userId !== '') {
            $query->where('user_id', $userId);
        }

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder->where('action', 'like', "%{$search}%")
                    ->orWhere('entity_type', 'like', "%{$search}%")
                    ->orWhere('ip_address', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($userQuery) => $userQuery
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%"))
                    ->orWhereHas('restaurant', fn ($restaurantQuery) => $restaurantQuery
                        ->where('name', 'like', "%{$search}%"));
            });
        }

        $paginator = $query->paginate(25);

        return ApiResponse::success(AuditLogResource::collection($paginator)->resolve(), [
            'current_page' => $paginator->currentPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }
}
