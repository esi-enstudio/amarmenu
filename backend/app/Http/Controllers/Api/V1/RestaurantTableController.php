<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\RestaurantTableStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreRestaurantTableRequest;
use App\Http\Requests\UpdateRestaurantTableRequest;
use App\Http\Requests\UpdateRestaurantTableStatusRequest;
use App\Http\Resources\RestaurantTableResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Pagination\CursorPagination;
use App\Support\SubscriptionLimitService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RestaurantTableController extends Controller
{
    public function __construct(private readonly SubscriptionLimitService $subscriptionLimits) {}

    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [RestaurantTable::class, $restaurant]);

        $perPage = CursorPagination::resolvePerPage($request, 20);
        $cursor = CursorPagination::resolveCursor($request, ['name', 'id']);
        $cacheKey = $cursor === null && $perPage === 20
            ? 'admin_tables'
            : 'admin_tables_'.hash('sha256', json_encode([
                'per_page' => $perPage,
                'cursor' => $cursor,
            ], JSON_THROW_ON_ERROR));
        $payload = CacheVersion::remember(
            "restaurant:{$restaurant->id}:content",
            $cacheKey,
            static function () use ($restaurant, $request, $perPage, $cursor): array {
                $paginator = RestaurantTable::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->orderBy('name')
                    ->orderBy('id')
                    ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

                return [
                    'data' => RestaurantTableResource::collection($paginator)->resolve($request),
                    'meta' => CursorPagination::meta($paginator),
                ];
            },
        );

        return ApiResponse::success(
            is_array($payload['data'] ?? null) ? $payload['data'] : [],
            is_array($payload['meta'] ?? null) ? $payload['meta'] : null,
        );
    }

    public function store(StoreRestaurantTableRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('create', [RestaurantTable::class, $restaurant]);
        $data = $request->validated();
        $data['restaurant_id'] = $restaurant->id;
        $data['is_active'] = $data['is_active'] ?? true;

        $table = DB::transaction(function () use ($request, $restaurant, $data): RestaurantTable {
            $this->subscriptionLimits->ensureCanCreateTable($restaurant);
            do {
                $code = strtolower(Str::random(8));
            } while (RestaurantTable::query()->where('code', $code)->exists());

            $table = RestaurantTable::create([
                ...$data,
                'code' => $code,
                'status' => RestaurantTableStatus::Available,
            ]);

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_table.created',
                'entity_type' => RestaurantTable::class,
                'entity_id' => $table->id,
                'metadata' => ['name' => $table->name, 'code' => $table->code, 'is_active' => $table->is_active],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            return $table;
        });

        return ApiResponse::success(new RestaurantTableResource($table), null, 201);
    }

    public function update(UpdateRestaurantTableRequest $request, Restaurant $restaurant, RestaurantTable $table): JsonResponse
    {
        $this->ensureBelongsToRestaurant($table, $restaurant);
        $this->authorize('update', $table);

        DB::transaction(function () use ($request, $restaurant, $table): void {
            $data = $request->validated();
            $table->fill($data);
            $table->save();

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_table.updated',
                'entity_type' => RestaurantTable::class,
                'entity_id' => $table->id,
                'metadata' => $data,
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);
        });

        return ApiResponse::success(new RestaurantTableResource($table->fresh()));
    }

    public function updateStatus(
        UpdateRestaurantTableStatusRequest $request,
        Restaurant $restaurant,
        string $table,
        OrderWorkflowService $workflow,
    ): JsonResponse {
        $record = RestaurantTable::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($table)
            ->firstOrFail();
        $this->authorize('updateStatus', $record);
        $updated = $workflow->updateTableStatus(
            $record,
            RestaurantTableStatus::from($request->validated('status')),
            $request->user(),
        );

        if ($updated === false) {
            $hasUnsettledOrders = in_array($request->validated('status'), ['available', 'cleaning'], true)
                && $workflow->hasUnsettledOrders($record);

            return ApiResponse::error(
                $hasUnsettledOrders ? 'table_has_unsettled_orders' : 'invalid_table_status_transition',
                $hasUnsettledOrders
                    ? 'The table cannot be released while any active order, open bill, or unsettled balance remains.'
                    : 'The table cannot make that status transition.',
                422,
            );
        }

        return ApiResponse::success(new RestaurantTableResource($updated));
    }

    public function destroy(Request $request, Restaurant $restaurant, RestaurantTable $table): JsonResponse
    {
        $this->ensureBelongsToRestaurant($table, $restaurant);
        $this->authorize('delete', $table);

        $hasBillHistory = DB::transaction(function () use ($request, $restaurant, $table): bool {
            $lockedTable = RestaurantTable::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($table->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (TableBill::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('restaurant_table_id', $lockedTable->id)
                ->exists()) {
                return true;
            }

            $lockedTable->delete();

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'restaurant_table.deleted',
                'entity_type' => RestaurantTable::class,
                'entity_id' => $lockedTable->id,
                'metadata' => null,
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            return false;
        });

        if ($hasBillHistory) {
            return ApiResponse::error(
                'table_has_bills',
                'A table with bill history cannot be deleted.',
                409,
            );
        }

        return ApiResponse::success(['deleted' => true]);
    }

    private function ensureBelongsToRestaurant(RestaurantTable $table, Restaurant $restaurant): void
    {
        if ($table->restaurant_id !== $restaurant->id) {
            abort(response()->json([
                'data' => null,
                'meta' => null,
                'errors' => [['code' => 'not_found', 'message' => 'Resource not found.']],
            ], 404));
        }
    }
}
