<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PublicPlatformSettingController extends Controller
{
    public function show(): JsonResponse
    {
        $setting = PlatformSetting::current();

        return ApiResponse::success([
            'support_email' => $setting->support_email,
        ]);
    }
}
