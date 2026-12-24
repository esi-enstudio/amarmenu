<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class RefundRequest extends Model
{
    use HasUuids;

    protected $fillable = [
        'payment_allocation_id',
        'counter_payment_id',
        'restaurant_id',
        'table_bill_id',
        'restaurant_table_id',
        'order_id',
        'currency',
        'amount',
        'idempotency_key',
        'request_hash',
        'reason',
        'status',
        'requested_by',
        'requested_by_name',
        'reviewed_by',
        'reviewed_by_name',
        'decision_reason',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'reviewed_at' => 'datetime',
        ];
    }

    public function allocation(): BelongsTo
    {
        return $this->belongsTo(PaymentAllocation::class, 'payment_allocation_id');
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function refund(): HasOne
    {
        return $this->hasOne(PaymentRefund::class);
    }
}
