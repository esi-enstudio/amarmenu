<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    use HasUuids;

    protected $fillable = [
        'bkash_number',
        'nagad_number',
        'bank_name',
        'bank_account_name',
        'bank_account_number',
        'bank_branch',
        'payment_instructions',
    ];

    public static function current(): self
    {
        return static::query()->first() ?? static::query()->create([]);
    }
}
