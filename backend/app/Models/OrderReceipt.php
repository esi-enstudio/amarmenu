<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderReceipt extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'restaurant_id',
        'order_id',
        'table_bill_order_id',
        'table_bill_id',
        'restaurant_table_id',
        'currency',
        'receipt_number',
        'snapshot',
        'issued_at',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'snapshot' => 'array',
            'issued_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function bill(): BelongsTo
    {
        return $this->belongsTo(TableBill::class, 'table_bill_id');
    }
}
