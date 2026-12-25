<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class ProfileController extends Controller
{
    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        if (array_key_exists('name', $data)) {
            $data['name'] = trim((string) $data['name']);
        }
        if (array_key_exists('email', $data)) {
            $data['email'] = Str::lower(trim((string) $data['email']));
        }
        if (array_key_exists('phone', $data)) {
            $data['phone'] = $data['phone'] === null ? null : trim((string) $data['phone']);
            if ($data['phone'] === '') {
                $data['phone'] = null;
            }
        }

        $user->fill($data);
        $user->save();

        return ApiResponse::success(new UserResource($user->fresh()));
    }
}
