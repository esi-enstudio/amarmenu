<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\PublicRestaurantResource;
use App\Http\Resources\RestaurantTableResource;
use App\Models\RestaurantTable;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

class PublicTableController extends Controller
{
    public function show(string $code): JsonResponse
    {
        $payload = CacheVersion::remember(
            'tables',
            "table_v2:{$code}",
            static function () use ($code): ?array {
                $table = RestaurantTable::query()
                    ->where('code', $code)
                    ->where('is_active', true)
                    ->whereHas('restaurant', fn (Builder $query): Builder => $query->active())
                    ->with('restaurant')
                    ->first();

                if (! $table || ! $table->restaurant) {
                    return null;
                }

                return [
                    'restaurant' => (new PublicRestaurantResource($table->restaurant))->resolve(),
                    'table' => (new RestaurantTableResource($table))->resolve(),
                ];
            },
        );

        if (! is_array($payload)) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        return ApiResponse::success($payload);
    }
}
