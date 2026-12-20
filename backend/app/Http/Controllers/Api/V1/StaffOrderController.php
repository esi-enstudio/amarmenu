<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffOrderController extends Controller
{
    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('viewAny', [Order::class, $restaurant]);

        $orders = Order::query()
            ->where('restaurant_id', $restaurant->id)
            ->with(['table', 'items'])
            ->orderByDesc('placed_at')
            ->get();

        return ApiResponse::success(OrderResource::collection($orders)->resolve($request));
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
