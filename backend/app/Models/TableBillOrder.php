<?php

namespace App\Models;

use App\Models\Concerns\BelongsToRestaurant;
use Database\Factories\TableBillOrderFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class TableBillOrder extends Model
{
    /** @use HasFactory<TableBillOrderFactory> */
    use BelongsToRestaurant, HasFactory, HasUuids;

    protected $fillable = [
        'table_bill_id',
        'order_id',
        'restaurant_id',
        'restaurant_table_id',
        'currency',
        'subtotal',
        'discount_amount',
        'tax_amount',
        'service_charge_amount',
        'total',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'service_charge_amount' => 'decimal:2',
            'total' => 'decimal:2',
        ];
    }

    public function bill(): BelongsTo
    {
        return $this->belongsTo(TableBill::class, 'table_bill_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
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
