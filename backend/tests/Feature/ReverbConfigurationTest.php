<?php

use Tests\TestCase;

uses(TestCase::class);

test('Reverb allows only the configured local origin by default', function () {
    expect(config('reverb.apps.apps.0.allowed_origins'))
        ->toBe(['localhost']);
});

test('broadcasting remains disabled by default', function () {
    expect(config('broadcasting.default'))
        ->toBeNull();
});
