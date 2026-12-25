<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Trusted Proxies
    |--------------------------------------------------------------------------
    |
    | The API is served behind the container Nginx gateway and the Astro BFF.
    | Those proxies set X-Forwarded-For with the real client IP. Trusting the
    | private container ranges lets Laravel resolve the client IP for rate
    | limits without exposing the backend to the public internet. Override
    | with TRUSTED_PROXIES when the deployment topology is different.
    |
    */

    'proxies' => env('TRUSTED_PROXIES', '127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16'),

];
