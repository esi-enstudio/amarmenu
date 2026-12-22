<?php

namespace Tests\Feature\Cache;

use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Support\Cache\CacheVersion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class CacheVersionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_remember_reuses_value_until_scope_is_bumped(): void
    {
        $calls = 0;
        $callback = function () use (&$calls): array {
            $calls++;

            return ['value' => $calls];
        };

        $this->assertSame(['value' => 1], CacheVersion::remember('test-scope', 'item', $callback, 60));
        $this->assertSame(['value' => 1], CacheVersion::remember('test-scope', 'item', $callback, 60));
        $this->assertSame(1, $calls);

        CacheVersion::bump('test-scope');

        $this->assertSame(['value' => 2], CacheVersion::remember('test-scope', 'item', $callback, 60));
        $this->assertSame(2, $calls);
    }

    public function test_model_changes_bump_configured_cache_scopes(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $scope = "restaurant:{$restaurant->id}:content";
        $before = CacheVersion::version($scope);

        $restaurant->update(['name' => 'Updated Restaurant']);

        $this->assertNotSame($before, CacheVersion::version($scope));

        $setting = PlatformSetting::query()->create(['bkash_number' => '01711111111']);
        $settingsScope = CacheVersion::version('settings');
        $setting->update(['bkash_number' => '01822222222']);

        $this->assertNotSame($settingsScope, CacheVersion::version('settings'));
    }
}
