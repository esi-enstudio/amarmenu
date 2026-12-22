<?php

return [
    'restaurant_auto_approve' => (bool) env('RESTAURANT_AUTO_APPROVE', false),
    'app_origin' => env('APP_ORIGIN', 'http://localhost:8080'),
    'cache_ttl' => (int) env('AMARMENU_CACHE_TTL', 3600),
];
