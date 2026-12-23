<?php

namespace App\Models;

use App\Enums\KitchenTaskStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KitchenTask extends Model
{
    use HasUuids;

    protected $fillable = [
        'restaurant_id',
        'order_id',
        'order_item_id',
        'kitchen_station_id',
        'station_name',
        'status',
    ];

    protected function casts(): array
    {
        return ['status' => KitchenTaskStatus::class];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class);
    }

    public function station(): BelongsTo
    {
        return $this->belongsTo(KitchenStation::class, 'kitchen_station_id');
    }
}
