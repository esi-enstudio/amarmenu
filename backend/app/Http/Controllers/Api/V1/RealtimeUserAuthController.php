<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Symfony\Component\HttpFoundation\Response;

class RealtimeUserAuthController extends Controller
{
    public function __invoke(Request $request): Response
    {
        if (! config('realtime.enabled') || config('broadcasting.default') !== 'reverb') {
            return $this->withSecurityHeaders(
                ApiResponse::error('realtime_unavailable', 'Realtime authorization is unavailable.', 503),
            );
        }

        $request->validate([
            'socket_id' => ['required', 'string', 'regex:/\A\d{1,20}\.\d{1,20}\z/'],
        ]);

        $user = $request->user();
        if (
            ! $user instanceof User
            || $user->status !== 'active'
            || ! $user->memberships()
                ->where('status', 'active')
                ->whereHas('restaurant', fn ($query) => $query->where('status', '!=', RestaurantStatus::Suspended->value))
                ->exists()
        ) {
            return $this->withSecurityHeaders(
                ApiResponse::error('forbidden', 'This action is unauthorized.', 403),
            );
        }

        $signedResponse = Broadcast::resolveAuthenticatedUser($request);
        if (is_string($signedResponse)) {
            $signedResponse = json_decode($signedResponse, true);
        }

        if (
            ! is_array($signedResponse)
            || ! is_string($signedResponse['auth'] ?? null)
            || ! is_string($signedResponse['user_data'] ?? null)
        ) {
            return $this->withSecurityHeaders(
                ApiResponse::error('realtime_unavailable', 'Realtime authorization is unavailable.', 503),
            );
        }

        return $this->withSecurityHeaders(response()->json([
            'auth' => $signedResponse['auth'],
            'user_data' => $signedResponse['user_data'],
        ]));
    }

    private function withSecurityHeaders(JsonResponse $response): JsonResponse
    {
        return $response->header('Cache-Control', 'no-store')
            ->header('Referrer-Policy', 'no-referrer')
            ->header('X-Content-Type-Options', 'nosniff');
    }
}
