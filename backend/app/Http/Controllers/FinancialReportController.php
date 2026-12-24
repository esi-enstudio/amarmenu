<?php

namespace App\Http\Controllers;

use App\Models\Restaurant;
use App\Support\ApiResponse;
use App\Support\Permissions\Permission;
use App\Support\Reports\FinancialReportQuery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinancialReportController extends Controller
{
    public function summary(
        Request $request,
        Restaurant $restaurant,
        FinancialReportQuery $reports,
    ): JsonResponse {
        abort_unless(
            $request->user()?->hasRestaurantPermission($restaurant, Permission::REPORTS_VIEW),
            403,
        );

        $filters = $request->validate([
            'range_days' => ['sometimes', 'integer', 'in:7,30,90'],
        ]);

        return ApiResponse::success(
            $reports->summarize($restaurant, (int) ($filters['range_days'] ?? 7)),
        );
    }
}
