<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePlatformSettingRequest;
use App\Http\Resources\PlatformSettingResource;
use App\Models\AuditLog;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PlatformSettingController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        return ApiResponse::success(new PlatformSettingResource(PlatformSetting::current()));
    }

    public function update(UpdatePlatformSettingRequest $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);
        $data = $request->validated();

        $setting = DB::transaction(function () use ($request, $data): PlatformSetting {
            $setting = PlatformSetting::current();
            $setting->fill($data);
            $setting->save();

            AuditLog::create([
                'restaurant_id' => null,
                'user_id' => $request->user()?->id,
                'action' => 'platform_settings.updated',
                'entity_type' => PlatformSetting::class,
                'entity_id' => $setting->id,
                'metadata' => ['changed' => array_keys($data)],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            return $setting;
        });

        return ApiResponse::success(new PlatformSettingResource($setting));
    }
}
