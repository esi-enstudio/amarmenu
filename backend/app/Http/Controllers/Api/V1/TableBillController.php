<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\FulfillmentType;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\AppendTableBillOrdersRequest;
use App\Http\Requests\StoreTableBillRequest;
use App\Http\Resources\TableBillEligibleOrderResource;
use App\Http\Resources\TableBillOrderResource;
use App\Http\Resources\TableBillSummaryResource;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Support\ApiResponse;
use App\Support\Orders\PaymentLedgerBalance;
use App\Support\Orders\TableBillConflictException;
use App\Support\Orders\TableBillService;
use App\Support\Pagination\CursorPagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TableBillController extends Controller
{
    public function index(
        Request $request,
        Restaurant $restaurant,
        PaymentLedgerBalance $balances,
    ): JsonResponse {
        $this->authorize('viewAny', [TableBill::class, $restaurant]);
        $filters = $request->validate([
            'table_id' => ['sometimes', 'uuid'],
            'status' => ['sometimes', 'in:open'],
        ]);
        $perPage = CursorPagination::resolvePerPage($request, 20);
        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);

        if (isset($filters['table_id'])) {
            RestaurantTable::query()
                ->where('restaurant_id', $restaurant->id)
                ->whereKey($filters['table_id'])
                ->firstOrFail();
        }

        $paginator = TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->with('table')
            ->withCount('orders')
            ->withSum('orders', 'subtotal')
            ->withSum('orders', 'discount_amount')
            ->withSum('orders', 'tax_amount')
            ->withSum('orders', 'service_charge_amount')
            ->withSum('orders', 'total')
            ->when(
                isset($filters['table_id']),
                static fn ($query) => $query->where('restaurant_table_id', $filters['table_id']),
            )
            ->when(
                isset($filters['status']),
                static fn ($query) => $query->where('status', $filters['status']),
            )
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        $balances->loadBillSummaries($paginator->getCollection());

        return ApiResponse::success(
            TableBillSummaryResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function eligibleOrders(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [TableBill::class, $restaurant]);
        $filters = $request->validate(['table_id' => ['required', 'uuid']]);
        $table = RestaurantTable::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($filters['table_id'])
            ->firstOrFail();
        $perPage = CursorPagination::resolvePerPage($request, 20);
        $cursor = CursorPagination::resolveCursor($request, ['placed_at', 'id']);
        $paginator = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('restaurant_table_id', $table->id)
            ->where('fulfillment_type', FulfillmentType::DineIn->value)
            ->where('currency', $restaurant->currency)
            ->where('payment_status', OrderPaymentStatus::Unpaid->value)
            ->whereNotIn('status', [
                OrderStatus::Completed->value,
                OrderStatus::Rejected->value,
                OrderStatus::Cancelled->value,
            ])
            ->whereDoesntHave('tableBillOrder')
            ->with('table')
            ->orderByDesc('placed_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            TableBillEligibleOrderResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function store(
        StoreTableBillRequest $request,
        Restaurant $restaurant,
        TableBillService $service,
    ): JsonResponse {
        $this->authorize('create', [TableBill::class, $restaurant]);

        try {
            $bill = $service->create(
                $restaurant,
                $request->validated('table_id'),
                $request->validated('order_ids'),
                $request->user(),
            );
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('bill_order_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new TableBillSummaryResource($bill))->resolve($request), null, 201);
    }

    public function show(Request $request, Restaurant $restaurant, string $bill): JsonResponse
    {
        $record = TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill)
            ->with('table')
            ->withCount('orders')
            ->withSum('orders', 'subtotal')
            ->withSum('orders', 'discount_amount')
            ->withSum('orders', 'tax_amount')
            ->withSum('orders', 'service_charge_amount')
            ->withSum('orders', 'total')
            ->firstOrFail();
        $this->authorize('view', $record);

        return ApiResponse::success((new TableBillSummaryResource($record))->resolve($request));
    }

    public function orders(
        Request $request,
        Restaurant $restaurant,
        string $bill,
        PaymentLedgerBalance $balances,
    ): JsonResponse {
        $record = TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill)
            ->firstOrFail();
        $this->authorize('view', $record);

        $perPage = CursorPagination::resolvePerPage($request, 20);
        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $paginator = TableBillOrder::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('table_bill_id', $record->id)
            ->with('order')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        $balances->loadOrderSummaries($paginator->getCollection());

        return ApiResponse::success(
            TableBillOrderResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function appendOrders(
        AppendTableBillOrdersRequest $request,
        Restaurant $restaurant,
        string $bill,
        TableBillService $service,
    ): JsonResponse {
        $record = TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill)
            ->firstOrFail();
        $this->authorize('append', $record);

        try {
            $updated = $service->append($record, $request->validated('order_ids'), $request->user());
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('bill_order_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new TableBillSummaryResource($updated))->resolve($request));
    }
}
