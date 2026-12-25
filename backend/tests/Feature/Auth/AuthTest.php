<?php

namespace Tests\Feature\Auth;

use App\Enums\MemberRole;
use App\Enums\RestaurantStatus;
use App\Models\Restaurant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_creates_user_pending_restaurant_owner_membership_and_token(): void
    {
        config()->set('amarmenu.restaurant_auto_approve', false);

        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
            'restaurant_slug' => 'food-corner',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.user.email', 'owner@example.com')
            ->assertJsonPath('data.restaurant.slug', 'food-corner')
            ->assertJsonPath('data.restaurant.status', RestaurantStatus::Pending->value)
            ->assertJsonPath('errors', null);

        $this->assertNotEmpty($response->json('data.token'));

        $this->assertDatabaseHas('users', ['email' => 'owner@example.com', 'is_super_admin' => false]);
        $this->assertDatabaseHas('restaurants', ['slug' => 'food-corner', 'status' => RestaurantStatus::Pending->value]);

        $user = User::where('email', 'owner@example.com')->firstOrFail();
        $restaurant = Restaurant::where('slug', 'food-corner')->firstOrFail();
        $this->assertDatabaseHas('restaurant_members', [
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => MemberRole::Owner->value,
            'status' => 'active',
        ]);
    }

    public function test_register_stores_owner_contact_on_restaurant(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
            'restaurant_slug' => 'food-corner',
        ])->assertCreated()
            ->assertJsonPath('data.restaurant.phone', '01700000000')
            ->assertJsonPath('data.restaurant.email', 'owner@example.com');

        $this->assertDatabaseHas('restaurants', [
            'slug' => 'food-corner',
            'phone' => '01700000000',
            'email' => 'owner@example.com',
        ]);
    }

    public function test_register_validates_required_fields_and_confirmation(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => '',
            'email' => 'bad',
            'password' => 'password123',
            'password_confirmation' => 'nope',
            'restaurant_name' => '',
        ]);

        $response->assertStatus(422)->assertJsonPath('data', null);
        $this->assertNotEmpty($response->json('errors'));
    }

    public function test_register_rejects_duplicate_email_and_slug(): void
    {
        User::factory()->create(['email' => 'owner@example.com']);
        Restaurant::factory()->create(['slug' => 'food-corner']);

        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
            'restaurant_slug' => 'food-corner',
        ]);

        $response->assertStatus(422);
        $fields = collect($response->json('errors'))->pluck('field')->all();
        $this->assertContains('email', $fields);
        $this->assertContains('restaurant_slug', $fields);
    }

    public function test_register_requires_phone(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
        ]);

        $response->assertUnprocessable();
        $this->assertContains('phone', collect($response->json('errors'))->pluck('field')->all());
    }

    public function test_register_requires_exactly_eleven_digit_phone(): void
    {
        foreach (['0170000000', '017000000000', '0170000000a'] as $index => $phone) {
            $response = $this->postJson('/api/v1/auth/register', [
                'name' => 'Owner Name',
                'email' => "owner{$index}@example.com",
                'phone' => $phone,
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'restaurant_name' => 'Food Corner',
                'restaurant_slug' => "food-corner-{$index}",
            ]);

            $response->assertUnprocessable();
            $this->assertContains('phone', collect($response->json('errors'))->pluck('field')->all());
        }
    }

    public function test_register_requires_restaurant_slug(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
        ]);

        $response->assertUnprocessable();
        $this->assertContains('restaurant_slug', collect($response->json('errors'))->pluck('field')->all());
    }

    public function test_register_rejects_duplicate_phone(): void
    {
        User::factory()->create(['phone' => '01700000000']);

        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
        ]);

        $response->assertUnprocessable();
        $this->assertContains('phone', collect($response->json('errors'))->pluck('field')->all());
    }

    public function test_public_account_availability_reports_taken_and_available_email_and_phone(): void
    {
        User::factory()->create(['email' => 'taken@example.com', 'phone' => '01700000000']);

        $this->getJson('/api/v1/public/account-availability?email=taken@example.com&phone=01700000000')
            ->assertOk()
            ->assertJsonPath('data.email_available', false)
            ->assertJsonPath('data.phone_available', false);

        $this->getJson('/api/v1/public/account-availability?email=new@example.com&phone=01800000000')
            ->assertOk()
            ->assertJsonPath('data.email_available', true)
            ->assertJsonPath('data.phone_available', true);
    }

    public function test_public_account_availability_requires_email_or_phone(): void
    {
        $this->getJson('/api/v1/public/account-availability')
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error');
    }

    public function test_login_returns_token_for_valid_credentials_and_401_for_invalid(): void
    {
        $user = User::factory()->create([
            'email' => 'owner@example.com',
            'password' => Hash::make('password123'),
        ]);

        $ok = $this->postJson('/api/v1/auth/login', [
            'email' => 'owner@example.com',
            'password' => 'password123',
        ]);
        $ok->assertOk()->assertJsonPath('data.user.email', 'owner@example.com');
        $this->assertNotEmpty($ok->json('data.token'));

        $bad = $this->postJson('/api/v1/auth/login', [
            'email' => 'owner@example.com',
            'password' => 'wrong',
        ]);
        $bad->assertStatus(401)->assertJsonPath('errors.0.code', 'invalid_credentials');
    }

    public function test_login_accepts_email_or_phone_in_username_field(): void
    {
        $user = User::factory()->create([
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => Hash::make('password123'),
        ]);

        $this->postJson('/api/v1/auth/login', [
            'username' => 'owner@example.com',
            'password' => 'password123',
        ])->assertOk()->assertJsonPath('data.user.id', $user->id);

        $this->postJson('/api/v1/auth/login', [
            'username' => '01700000000',
            'password' => 'password123',
        ])->assertOk()->assertJsonPath('data.user.id', $user->id);
    }

    public function test_login_returns_401_for_unknown_phone(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'username' => '01999999999',
            'password' => 'password123',
        ])->assertStatus(401)->assertJsonPath('errors.0.code', 'invalid_credentials');
    }

    public function test_me_requires_auth_and_returns_user_with_memberships(): void
    {
        $this->getJson('/api/v1/auth/me')->assertStatus(401);

        $user = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['name' => 'Demo R', 'slug' => 'demo-r']);
        $user->memberships()->create([
            'restaurant_id' => $restaurant->id,
            'role' => MemberRole::Owner->value,
            'status' => 'active',
        ]);
        $token = $user->createToken('bff')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer '.$token)->getJson('/api/v1/auth/me');
        $response->assertOk()
            ->assertJsonPath('data.user.email', $user->email)
            ->assertJsonPath('data.memberships.0.restaurant.slug', 'demo-r')
            ->assertJsonPath('data.memberships.0.role', MemberRole::Owner->value);
    }

    public function test_me_endpoint_is_rate_limited(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('bff')->plainTextToken;
        $headers = ['Authorization' => 'Bearer '.$token];

        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/api/v1/auth/me', $headers)->assertOk();
        }

        $this->getJson('/api/v1/auth/me', $headers)->assertStatus(429);
    }

    public function test_logout_revokes_current_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('bff')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
    }

    public function test_logout_endpoint_is_rate_limited(): void
    {
        $user = User::factory()->create();

        for ($i = 0; $i < 60; $i++) {
            $token = $user->createToken('bff')->plainTextToken;

            $this->withHeader('Authorization', 'Bearer '.$token)
                ->postJson('/api/v1/auth/logout')
                ->assertOk();

            $this->app['auth']->forgetGuards();
        }

        $token = $user->createToken('bff')->plainTextToken;
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/logout')
            ->assertStatus(429);
    }

    public function test_refresh_rotates_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('bff')->plainTextToken;
        $oldId = PersonalAccessToken::query()->sole()->id;

        $response = $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/refresh');

        $response->assertOk();
        $newToken = $response->json('data.token');
        $this->assertNotEmpty($newToken);
        $this->assertNotSame($token, $newToken);
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $oldId]);

        $this->withHeader('Authorization', 'Bearer '.$newToken)
            ->getJson('/api/v1/auth/me')
            ->assertOk();
    }

    public function test_expired_or_missing_token_returns_standard_401_envelope(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('bff', ['*'], now()->subMinute())->plainTextToken;

        $expired = $this->withHeader('Authorization', 'Bearer '.$token)->getJson('/api/v1/auth/me');
        $expired->assertStatus(401)->assertJsonPath('errors.0.code', 'unauthenticated');

        $missing = $this->getJson('/api/v1/auth/me', ['Authorization' => 'Bearer not-a-real-token']);
        $missing->assertStatus(401)->assertJsonPath('data', null);
    }

    public function test_login_rate_limiter_returns_429_not_500(): void
    {
        User::factory()->create([
            'email' => 'limit@example.com',
            'password' => Hash::make('password123'),
        ]);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'limit@example.com',
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'limit@example.com',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(429)->assertJsonPath('errors.0.code', 'too_many_requests');
    }

    public function test_authenticated_user_can_update_their_own_profile(): void
    {
        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'old@example.com',
            'phone' => '01700000000',
        ]);
        $other = User::factory()->create([
            'email' => 'other@example.com',
            'phone' => '01800000000',
        ]);
        $token = $user->createToken('bff')->plainTextToken;
        $headers = ['Authorization' => 'Bearer '.$token];

        $this->patchJson('/api/v1/auth/profile', [
            'name' => 'New Name',
            'email' => 'new@example.com',
            'phone' => '01900000000',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.email', 'new@example.com')
            ->assertJsonPath('data.phone', '01900000000');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'New Name',
            'email' => 'new@example.com',
            'phone' => '01900000000',
        ]);
        $this->assertDatabaseHas('users', ['id' => $other->id, 'email' => 'other@example.com']);

        $this->patchJson('/api/v1/auth/profile', [
            'email' => 'OTHER@example.com',
            'phone' => '01800000000',
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'email');

        $this->patchJson('/api/v1/auth/profile', ['phone' => '123'], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'phone');

        $this->app['auth']->forgetGuards();
        $this->patchJson('/api/v1/auth/profile', ['name' => 'Nope'])->assertUnauthorized();
    }

    public function test_register_normalizes_email_and_rejects_case_insensitive_duplicates(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Upper Owner',
            'email' => 'Owner@Example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
            'restaurant_slug' => 'food-corner',
        ])->assertCreated()
            ->assertJsonPath('data.user.email', 'owner@example.com');

        $this->assertDatabaseHas('users', ['email' => 'owner@example.com']);

        $duplicate = $this->postJson('/api/v1/auth/register', [
            'name' => 'Second Owner',
            'email' => 'OWNER@example.com',
            'phone' => '01700000001',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Second Corner',
            'restaurant_slug' => 'second-corner',
        ]);

        $duplicate->assertStatus(422);
        $this->assertContains('email', collect($duplicate->json('errors'))->pluck('field')->all());
    }

    public function test_public_account_availability_is_case_insensitive_for_email(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->getJson('/api/v1/public/account-availability?email=TAKEN@Example.com')
            ->assertOk()
            ->assertJsonPath('data.email_available', false);
    }

    public function test_password_reset_revokes_existing_tokens(): void
    {
        $user = User::factory()->create([
            'email' => 'owner@example.com',
            'password' => Hash::make('old-password'),
        ]);
        $token = $user->createToken('bff')->plainTextToken;
        $resetToken = Password::broker()->createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => $user->email,
            'password' => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('errors.0.code', 'unauthenticated');

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'new-password-123',
        ])->assertOk();
    }

    public function test_tokens_expire_after_seven_days(): void
    {
        $this->assertSame(10080, config('sanctum.expiration'));

        $user = User::factory()->create();
        $token = $user->createToken('bff')->plainTextToken;

        $this->travel(6)->days();
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertOk();

        $this->travel(2)->days();
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('errors.0.code', 'unauthenticated');
    }

    public function test_register_rate_limit_uses_forwarded_client_ip(): void
    {
        $firstIp = ['X-Forwarded-For' => '203.0.113.10'];
        $secondIp = ['X-Forwarded-For' => '203.0.113.11'];

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/auth/register', [], $firstIp)->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/register', [], $firstIp)
            ->assertStatus(429)
            ->assertJsonPath('errors.0.code', 'too_many_requests');

        $this->postJson('/api/v1/auth/register', [], $secondIp)->assertStatus(422);
    }

    public function test_rate_limit_resolves_client_ip_through_internal_proxy_chain(): void
    {
        $this->withServerVariables(['REMOTE_ADDR' => '172.18.0.2']);
        $headers = ['X-Forwarded-For' => '203.0.113.30, 172.18.0.4'];

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/auth/register', [], $headers)->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/register', [], $headers)
            ->assertStatus(429)
            ->assertJsonPath('errors.0.code', 'too_many_requests');

        $this->postJson('/api/v1/auth/register', [], ['X-Forwarded-For' => '203.0.113.31'])
            ->assertStatus(422);
    }

    public function test_reset_password_endpoint_is_rate_limited(): void
    {
        $headers = ['X-Forwarded-For' => '203.0.113.20'];

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/auth/reset-password', [], $headers)->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/reset-password', [], $headers)
            ->assertStatus(429)
            ->assertJsonPath('errors.0.code', 'too_many_requests');
    }
}
