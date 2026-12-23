<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $tasks = $this->resource->relationLoaded('kitchenTasks')
            ? $this->resource->kitchenTasks
            : collect();
        $preparationStatus = 'pending';
        if ($tasks->isNotEmpty()) {
            if ($tasks->every(fn ($task): bool => $task->status->value === 'ready')) {
                $preparationStatus = 'ready';
            } elseif ($tasks->contains(fn ($task): bool => $task->status->value === 'preparing')) {
                $preparationStatus = 'preparing';
            }
        }

        return [
            'id' => $this->id,
            'menu_product_id' => $this->menu_product_id,
            'product_name' => $this->product_name,
            'quantity' => $this->quantity,
            'special_instructions' => $this->special_instructions,
            'preparation_status' => $preparationStatus,
            'served_quantity' => $this->served_quantity,
            'serving_status' => $this->servingStatus(),
            'kitchen_tasks' => $tasks->map(fn ($task): array => [
                'id' => $task->id,
                'station_name' => $task->station_name,
                'status' => $task->status->value,
            ])->values()->all(),
            'unit_price' => $this->unit_price,
            'line_total' => $this->line_total,
        ];
    }
}
