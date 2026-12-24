<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\RejectRefundRequest;
use App\Http\Requests\StoreCounterPaymentRequest;
use App\Http\Requests\StorePaymentAdjustmentRequest;
use App\Http\Requests\StoreRefundRequest;
use App\Http\Resources\CounterPaymentResource;
use App\Http\Resources\PaymentAdjustmentResource;
use App\Http\Resources\RefundRequestResource;
use App\Models\CounterPayment;
use App\Models\RefundRequest;
use App\Models\Restaurant;
use App\Models\TableBill;
use App\Support\ApiResponse;
use App\Support\Orders\CounterPaymentService;
use App\Support\Orders\RefundWorkflowService;
use App\Support\Orders\TableBillConflictException;
use App\Support\Pagination\CursorPagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CounterPaymentController extends Controller
{
    public function index(Request $request, Restaurant $restaurant, string $bill): JsonResponse
    {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('view', $record);
        $perPage = CursorPagination::resolvePerPage($request, 20);
        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $paginator = CounterPayment::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('table_bill_id', $record->id)
            ->with(['recorder', 'allocations.order', 'allocations.billOrder'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);
        $summaryBill = $this->summaryBill($restaurant, $record->id);
        foreach ($paginator->getCollection() as $payment) {
            $payment->setRelation('bill', $summaryBill);
        }

        return ApiResponse::success(
            CounterPaymentResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function store(
        StoreCounterPaymentRequest $request,
        Restaurant $restaurant,
        string $bill,
        CounterPaymentService $service,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('record', $record);
        $idempotencyKey = trim((string) $request->header('Idempotency-Key'));
        if ($idempotencyKey === '' || strlen($idempotencyKey) > 128) {
            return ApiResponse::error('invalid_idempotency_key', 'A valid Idempotency-Key header is required.', 400);
        }

        try {
            $payment = $service->record(
                $restaurant,
                $record,
                $request->validated(),
                $request->user(),
                $idempotencyKey,
            );
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('payment_conflict', $exception->getMessage(), 409);
        }

        $payment->setRelation('bill', $this->summaryBill($restaurant, $record->id));

        return ApiResponse::success((new CounterPaymentResource($payment))->resolve($request), null, 201);
    }

    public function storeRefundRequest(
        StoreRefundRequest $request,
        Restaurant $restaurant,
        string $bill,
        RefundWorkflowService $service,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('requestRefund', $record);
        $idempotencyKey = trim((string) $request->header('Idempotency-Key'));
        if ($idempotencyKey === '' || strlen($idempotencyKey) > 128) {
            return ApiResponse::error('invalid_idempotency_key', 'A valid Idempotency-Key header is required.', 400);
        }

        try {
            $refundRequest = $service->request(
                $restaurant,
                $record,
                $request->validated(),
                $request->user(),
                $idempotencyKey,
            );
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('refund_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new RefundRequestResource($refundRequest))->resolve($request), null, 201);
    }

    public function recordRefund(
        Request $request,
        Restaurant $restaurant,
        string $bill,
        string $refundRequest,
        RefundWorkflowService $service,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('recordRefund', $record);
        $refundRecord = $this->refundRequest($restaurant, $record, $refundRequest);

        try {
            $updated = $service->record($restaurant, $record, $refundRecord, $request->user());
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('refund_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new RefundRequestResource($updated))->resolve($request));
    }

    public function refundRequests(
        Request $request,
        Restaurant $restaurant,
        string $bill,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('view', $record);
        $perPage = CursorPagination::resolvePerPage($request, 20);
        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $paginator = RefundRequest::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('table_bill_id', $record->id)
            ->with(['requester', 'reviewer', 'refund.approver'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            RefundRequestResource::collection($paginator)->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function approveRefund(
        Request $request,
        Restaurant $restaurant,
        string $bill,
        string $refundRequest,
        RefundWorkflowService $service,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('approveRefund', $record);
        $refundRecord = $this->refundRequest($restaurant, $record, $refundRequest);

        try {
            $updated = $service->approve($restaurant, $record, $refundRecord, $request->user());
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('refund_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new RefundRequestResource($updated))->resolve($request));
    }

    public function rejectRefund(
        RejectRefundRequest $request,
        Restaurant $restaurant,
        string $bill,
        string $refundRequest,
        RefundWorkflowService $service,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('approveRefund', $record);
        $refundRecord = $this->refundRequest($restaurant, $record, $refundRequest);

        try {
            $updated = $service->reject(
                $restaurant,
                $record,
                $refundRecord,
                $request->validated('reason'),
                $request->user(),
            );
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('refund_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new RefundRequestResource($updated))->resolve($request));
    }

    public function storeAdjustment(
        StorePaymentAdjustmentRequest $request,
        Restaurant $restaurant,
        string $bill,
        string $payment,
        CounterPaymentService $service,
    ): JsonResponse {
        $record = $this->bill($restaurant, $bill);
        $this->authorize('recordAdjustment', $record);
        $paymentRecord = CounterPayment::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('table_bill_id', $record->id)
            ->whereKey($payment)
            ->firstOrFail();
        $idempotencyKey = trim((string) $request->header('Idempotency-Key'));
        if ($idempotencyKey === '' || strlen($idempotencyKey) > 128) {
            return ApiResponse::error('invalid_idempotency_key', 'A valid Idempotency-Key header is required.', 400);
        }

        try {
            $adjustment = $service->recordAdjustment(
                $restaurant,
                $record,
                $paymentRecord,
                $request->validated(),
                $request->user(),
                $idempotencyKey,
            );
        } catch (TableBillConflictException $exception) {
            return ApiResponse::error('payment_conflict', $exception->getMessage(), 409);
        }

        return ApiResponse::success((new PaymentAdjustmentResource($adjustment))->resolve($request), null, 201);
    }

    private function bill(Restaurant $restaurant, string $bill): TableBill
    {
        return TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill)
            ->firstOrFail();
    }

    private function summaryBill(Restaurant $restaurant, string $bill): TableBill
    {
        return TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill)
            ->with(['table', 'orders'])
            ->withCount('orders')
            ->firstOrFail();
    }

    private function refundRequest(Restaurant $restaurant, TableBill $bill, string $refundRequest): RefundRequest
    {
        return RefundRequest::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('table_bill_id', $bill->id)
            ->whereKey($refundRequest)
            ->firstOrFail();
    }
}
