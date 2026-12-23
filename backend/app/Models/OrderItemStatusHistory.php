<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItemStatusHistory extends Model
{
    use HasUuids;

    public const UPDATED_AT = null;

    protected $fillable = [
        'restaurant_id',
        'order_id',
        'order_item_id',
        'kitchen_task_id',
        'actor_id',
        'workflow',
        'from_status',
        'to_status',
        'quantity',
        'source',
        'created_at',
    ];

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'created_at' => 'datetime'];
    }

    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class);
    }

    public function kitchenTask(): BelongsTo
    {
        return $this->belongsTo(KitchenTask::class);
    }
}
