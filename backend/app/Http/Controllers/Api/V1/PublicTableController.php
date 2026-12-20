<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\RestaurantResource;
use App\Http\Resources\RestaurantTableResource;
use App\Models\RestaurantTable;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

class PublicTableController extends Controller
{
    public function show(string $code): JsonResponse
    {
        $table = RestaurantTable::query()
            ->where('code', $code)
            ->where('is_active', true)
            ->whereHas('restaurant', fn (Builder $query): Builder => $query->active())
            ->with('restaurant')
            ->firstOrFail();

        return ApiResponse::success([
            'restaurant' => (new RestaurantResource($table->restaurant))->resolve(),
            'table' => (new RestaurantTableResource($table))->resolve(),
        ]);
    }
}
