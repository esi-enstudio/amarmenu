<?php

namespace App\Support\Cache;

use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

final class CacheVersion
{
    public static function remember(string $scope, string $key, Closure $callback, ?int $ttl = null): mixed
    {
        $ttl ??= max(1, (int) config('amarmenu.cache_ttl', 3600));

        return Cache::remember(self::key($scope, $key), $ttl, $callback);
    }

    public static function key(string $scope, string $key): string
    {
        return sprintf('amarmenu:v1:%s:v%s:%s', $scope, self::version($scope), $key);
    }

    public static function version(string $scope): string
    {
        return (string) Cache::rememberForever(
            self::versionKey($scope),
            static fn (): string => (string) Str::uuid(),
        );
    }

    public static function bump(string $scope): void
    {
        Cache::forever(self::versionKey($scope), (string) Str::uuid());
    }

    private static function versionKey(string $scope): string
    {
        return 'amarmenu:versions:'.$scope;
    }
}
