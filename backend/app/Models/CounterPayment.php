<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CounterPayment extends Model
{
    use HasUuids;

    protected $fillable = [
        'restaurant_id',
        'table_bill_id',
        'restaurant_table_id',
        'currency',
        'method',
        'amount',
        'idempotency_key',
        'request_hash',
        'recorded_by',
        'recorded_by_name',
        'reference',
        'notes',
    ];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2'];
    }

    public function bill(): BelongsTo
    {
        return $this->belongsTo(TableBill::class, 'table_bill_id');
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(PaymentAllocation::class);
    }
}
