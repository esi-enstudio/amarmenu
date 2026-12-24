<?php

namespace App\Models;

use App\Enums\RealtimeEventType;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RealtimeOutboxEvent extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'restaurant_id',
        'event_type',
        'schema_version',
        'aggregate_type',
        'aggregate_id',
        'source_reference',
        'payload',
        'created_at',
        'available_at',
        'delivery_attempts',
        'lease_token',
        'lease_expires_at',
        'published_at',
        'failed_at',
        'last_error',
    ];

    protected function casts(): array
    {
        return [
            'event_type' => RealtimeEventType::class,
            'schema_version' => 'integer',
            'payload' => 'array',
            'created_at' => 'datetime',
            'available_at' => 'datetime',
            'delivery_attempts' => 'integer',
            'lease_expires_at' => 'datetime',
            'published_at' => 'datetime',
            'failed_at' => 'datetime',
        ];
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }
}
