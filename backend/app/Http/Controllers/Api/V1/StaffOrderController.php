<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\FulfillmentType;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Pagination\CursorPagination;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffOrderController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [Order::class, $restaurant]);

        $perPage = CursorPagination::resolvePerPage($request, 10);
        $cursor = CursorPagination::resolveCursor($request, ['placed_at', 'id']);

        $query = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->with(['table', 'items']);

        $status = trim((string) $request->query('status', ''));
        if ($status !== '' && in_array($status, array_column(OrderStatus::cases(), 'value'), true)) {
            $query->where('status', $status);
        }

        $type = trim((string) $request->query('type', ''));
        if ($type !== '' && in_array($type, array_column(FulfillmentType::cases(), 'value'), true)) {
            $query->where('fulfillment_type', $type);
        }

        $search = mb_strtolower(trim((string) $request->query('q', '')));
        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder->whereRaw('LOWER(order_number) LIKE ?', ["%{$search}%"])
                    ->orWhereRaw('LOWER(customer_name) LIKE ?', ["%{$search}%"])
                    ->orWhereRaw('LOWER(customer_phone) LIKE ?', ["%{$search}%"]);
            });
        }

        $paginator = $query
            ->orderByDesc('placed_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            OrderResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function show(Request $request, Restaurant $restaurant, string $order): JsonResponse
    {
        $order = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($order)
            ->with(['table', 'items'])
            ->firstOrFail();

        $this->authorize('view', $order);

        return ApiResponse::success((new OrderResource($order))->resolve($request));
    }
}
