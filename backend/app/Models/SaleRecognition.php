<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SaleRecognition extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'restaurant_id',
        'order_id',
        'order_receipt_id',
        'table_bill_order_id',
        'table_bill_id',
        'restaurant_table_id',
        'currency',
        'subtotal',
        'discount_amount',
        'tax_amount',
        'service_charge_amount',
        'gross_amount',
        'source_reference',
        'recognized_at',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'service_charge_amount' => 'decimal:2',
            'gross_amount' => 'decimal:2',
            'recognized_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function receipt(): BelongsTo
    {
        return $this->belongsTo(OrderReceipt::class, 'order_receipt_id');
    }
}
