<?php

namespace App\Support;

use Illuminate\Http\JsonResponse;

class ApiResponse
{
    public static function success(mixed $data = null, mixed $meta = null, int $status = 200): JsonResponse
    {
        return response()->json([
            'data' => $data,
            'meta' => $meta,
            'errors' => null,
        ], $status);
    }

    public static function error(string $code, string $message, int $status, ?string $field = null, mixed $meta = null): JsonResponse
    {
        $error = ['code' => $code, 'message' => $message];
        if ($field !== null) {
            $error['field'] = $field;
        }

        return response()->json([
            'data' => null,
            'meta' => $meta,
            'errors' => [$error],
        ], $status);
    }

    /** @param array<int, array{code:string,message:string,field?:string}> $errors */
    public static function errors(array $errors, int $status, mixed $meta = null): JsonResponse
    {
        return response()->json([
            'data' => null,
            'meta' => $meta,
            'errors' => array_values($errors),
        ], $status);
    }
}
