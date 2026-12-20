<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RefreshController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $current = $user->currentAccessToken();
        if ($current) {
            $current->delete();
        }

        $token = $user->createToken('bff')->plainTextToken;

        return ApiResponse::success(['token' => $token]);
    }
}
