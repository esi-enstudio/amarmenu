<?php

namespace App\Models;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Concerns\BelongsToRestaurant;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use BelongsToRestaurant, HasFactory, HasUuids;

    protected $fillable = [
        'restaurant_id',
        'restaurant_table_id',
        'order_number',
        'tracking_token',
        'fulfillment_type',
        'status',
        'kitchen_status',
        'payment_status',
        'customer_name',
        'customer_phone',
        'note',
        'currency',
        'subtotal',
        'total',
        'discount_amount',
        'tax_amount',
        'service_charge_amount',
        'placed_at',
        'confirmed_at',
        'rejected_at',
        'completed_at',
        'opened_at',
        'rejection_reason',
    ];

    protected function casts(): array
    {
        return [
            'fulfillment_type' => FulfillmentType::class,
            'status' => OrderStatus::class,
            'kitchen_status' => KitchenAcceptanceStatus::class,
            'payment_status' => OrderPaymentStatus::class,
            'subtotal' => 'decimal:2',
            'total' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'service_charge_amount' => 'decimal:2',
            'placed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'rejected_at' => 'datetime',
            'completed_at' => 'datetime',
            'opened_at' => 'datetime',
        ];
    }

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function table(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class, 'restaurant_table_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function itemExceptions(): HasMany
    {
        return $this->hasMany(OrderItemException::class)->orderBy('created_at')->orderBy('id');
    }

    public function kitchenTasks(): HasMany
    {
        return $this->hasMany(KitchenTask::class);
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('created_at');
    }

    public function tableBillOrder(): HasOne
    {
        return $this->hasOne(TableBillOrder::class);
    }

    public function receipt(): HasOne
    {
        return $this->hasOne(OrderReceipt::class);
    }

    public function saleRecognition(): HasOne
    {
        return $this->hasOne(SaleRecognition::class);
    }
}
