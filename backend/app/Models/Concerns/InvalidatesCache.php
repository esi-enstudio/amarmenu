<?php

namespace App\Models\Concerns;

use App\Support\Cache\CacheVersion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

trait InvalidatesCache
{
    protected static function bootInvalidatesCache(): void
    {
        static::saved(function (Model $model): void {
            $model->invalidateCacheScopes();
        });

        static::deleted(function (Model $model): void {
            $model->invalidateCacheScopes();
        });

        if (method_exists(static::class, 'restored')) {
            static::restored(function (Model $model): void {
                $model->invalidateCacheScopes();
            });
        }

        if (method_exists(static::class, 'forceDeleted')) {
            static::forceDeleted(function (Model $model): void {
                $model->invalidateCacheScopes();
            });
        }
    }

    protected function invalidateCacheScopes(): void
    {
        foreach ($this->cacheScopes() as $scope) {
            CacheVersion::bump($scope);

            if (DB::transactionLevel() > 0) {
                DB::afterCommit(static fn () => CacheVersion::bump($scope));
            }
        }
    }

    /**
     * @return array<int, string>
     */
    abstract protected function cacheScopes(): array;
}
