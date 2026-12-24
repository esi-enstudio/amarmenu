<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Http\Resources\OrderReceiptResource;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\TableBill;
use App\Support\ApiResponse;
use App\Support\Orders\OrderReceiptService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderReceiptController extends Controller
{
    public function publicShow(Request $request, string $order_number): JsonResponse
    {
        $trackingToken = $request->query('token');
        if (! is_string($trackingToken) || $trackingToken === '') {
            abort(404);
        }

        $order = Order::query()
            ->withoutGlobalScope('restaurant')
            ->with('receipt')
            ->where('order_number', $order_number)
            ->where('tracking_token', $trackingToken)
            ->where('status', OrderStatus::Completed->value)
            ->firstOrFail();
        if ($order->receipt === null) {
            abort(404);
        }

        return ApiResponse::success((new OrderReceiptResource($order->receipt))->resolve($request));
    }

    public function show(Request $request, Restaurant $restaurant, string $order): JsonResponse
    {
        $record = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($order)
            ->with('receipt')
            ->firstOrFail();
        $this->authorize('viewReceipt', $record);
        if ($record->status !== OrderStatus::Completed || $record->receipt === null) {
            return ApiResponse::error(
                'receipt_not_ready',
                'A receipt is available after the order is completed.',
                409,
            );
        }

        return ApiResponse::success((new OrderReceiptResource($record->receipt))->resolve($request));
    }

    public function showBill(
        Request $request,
        Restaurant $restaurant,
        string $bill,
        OrderReceiptService $receipts,
    ): JsonResponse {
        $record = TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bill)
            ->firstOrFail();
        $this->authorize('view', $record);
        $snapshot = $receipts->billReceipt($record);
        if ($snapshot === null) {
            return ApiResponse::error(
                'bill_receipt_not_ready',
                'A bill receipt is available after the bill is settled and every order is completed.',
                409,
            );
        }

        return ApiResponse::success($snapshot);
    }
}
