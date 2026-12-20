<?php

namespace App\Support;

class TenantContext
{
    public ?string $restaurantId = null;

    public function set(?string $restaurantId): void
    {
        $this->restaurantId = $restaurantId;
    }
}
