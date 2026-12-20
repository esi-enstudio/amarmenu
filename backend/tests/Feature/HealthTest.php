<?php

namespace Tests\Feature;

use Tests\TestCase;

class HealthTest extends TestCase
{
    public function test_health_endpoint_returns_standard_envelope(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertOk()->assertExactJson([
            'data' => ['status' => 'ok'],
            'meta' => null,
            'errors' => null,
        ]);
    }
}
