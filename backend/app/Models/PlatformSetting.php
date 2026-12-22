<?php

namespace App\Models;

use App\Models\Concerns\InvalidatesCache;
use App\Support\Cache\CacheVersion;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    use HasUuids, InvalidatesCache;

    protected $fillable = [
        'bkash_number',
        'nagad_number',
        'bank_name',
        'bank_account_name',
        'bank_account_number',
        'bank_branch',
        'routing_number',
        'payment_instructions',
        'require_manual_approval',
        'default_subscription_plan_id',
        'default_currency',
        'default_timezone',
        'support_email',
    ];

    protected function casts(): array
    {
        return [
            'require_manual_approval' => 'boolean',
        ];
    }

    public static function current(): self
    {
        $attributes = CacheVersion::remember(
            'settings',
            'current',
            static function (): ?array {
                $setting = static::query()->first();

                return $setting?->getAttributes();
            },
        );

        if (! is_array($attributes)) {
            $setting = static::query()->first() ?? static::query()->create([
                'require_manual_approval' => true,
                'default_currency' => 'BDT',
                'default_timezone' => 'Asia/Dhaka',
                'support_email' => 'support@amarmenu.app',
            ]);
            $setting->refresh();
            $attributes = CacheVersion::remember(
                'settings',
                'current',
                static fn (): array => $setting->getAttributes(),
            );
        }

        return (new static)->newFromBuilder(is_array($attributes) ? $attributes : []);
    }

    /**
     * @return array<int, string>
     */
    protected function cacheScopes(): array
    {
        return ['settings'];
    }
}
