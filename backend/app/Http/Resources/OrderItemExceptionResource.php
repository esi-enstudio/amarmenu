<?php

namespace App\Http\Resources;

use App\Models\OrderItemException;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderItemExceptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var OrderItemException $exception */
        $exception = $this->resource;

        return [
            'id' => $exception->id,
            'order_item_id' => $exception->order_item_id,
            'reason' => $exception->reason,
            'consent_method' => $exception->consent_method,
            'removed_amount' => $exception->removed_amount,
            'subtotal_before' => $exception->subtotal_before,
            'subtotal_after' => $exception->subtotal_after,
            'total_before' => $exception->total_before,
            'total_after' => $exception->total_after,
            'actor' => $exception->actor === null
                ? null
                : ['id' => $exception->actor->id, 'name' => $exception->actor->name],
            'created_at' => $exception->created_at?->toISOString(),
        ];
    }
}
