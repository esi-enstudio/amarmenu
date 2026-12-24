<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinancialLedgerEntry extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'restaurant_id',
        'table_bill_id',
        'restaurant_table_id',
        'order_id',
        'currency',
        'purpose',
        'direction',
        'amount',
        'source_type',
        'source_id',
        'source_reference',
        'payment_allocation_id',
        'payment_refund_id',
        'payment_adjustment_id',
        'created_at',
    ];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'created_at' => 'datetime'];
    }

    public function allocation(): BelongsTo
    {
        return $this->belongsTo(PaymentAllocation::class, 'payment_allocation_id');
    }

    public function refund(): BelongsTo
    {
        return $this->belongsTo(PaymentRefund::class, 'payment_refund_id');
    }

    public function adjustment(): BelongsTo
    {
        return $this->belongsTo(PaymentAdjustment::class, 'payment_adjustment_id');
    }
}
