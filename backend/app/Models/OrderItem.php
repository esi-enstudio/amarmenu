<?php

namespace App\Models;

use App\Models\Concerns\BelongsToRestaurant;
use Database\Factories\OrderItemFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class OrderItem extends Model
{
    /** @use HasFactory<OrderItemFactory> */
    use BelongsToRestaurant, HasFactory, HasUuids;

    protected $fillable = [
        'order_id',
        'restaurant_id',
        'menu_product_id',
        'product_name',
        'quantity',
        'unit_price',
        'line_total',
        'special_instructions',
        'served_quantity',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'unit_price' => 'decimal:2',
            'line_total' => 'decimal:2',
            'served_quantity' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function menuProduct(): BelongsTo
    {
        return $this->belongsTo(MenuProduct::class);
    }

    public function kitchenTasks(): HasMany
    {
        return $this->hasMany(KitchenTask::class);
    }

    public function exception(): HasOne
    {
        return $this->hasOne(OrderItemException::class);
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(OrderItemStatusHistory::class)->orderBy('created_at');
    }

    public function servingStatus(): string
    {
        if ($this->served_quantity === 0) {
            return 'pending';
        }

        return $this->served_quantity >= $this->quantity ? 'served' : 'partially_served';
    }
}
