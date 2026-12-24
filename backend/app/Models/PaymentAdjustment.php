<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PaymentAdjustment extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'payment_allocation_id',
        'counter_payment_id',
        'restaurant_id',
        'table_bill_id',
        'restaurant_table_id',
        'order_id',
        'currency',
        'adjustment_type',
        'amount',
        'idempotency_key',
        'request_hash',
        'recorded_by',
        'recorded_by_name',
        'reason',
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

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
