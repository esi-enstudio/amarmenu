<?php

namespace App\Models;

use App\Models\Concerns\BelongsToRestaurant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItemException extends Model
{
    use BelongsToRestaurant, HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'restaurant_id',
        'order_id',
        'order_item_id',
        'actor_id',
        'reason',
        'consent_method',
        'removed_amount',
        'subtotal_before',
        'subtotal_after',
        'total_before',
        'total_after',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'removed_amount' => 'decimal:2',
            'subtotal_before' => 'decimal:2',
            'subtotal_after' => 'decimal:2',
            'total_before' => 'decimal:2',
            'total_after' => 'decimal:2',
            'created_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class, 'order_item_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
