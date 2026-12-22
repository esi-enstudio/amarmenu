<?php

namespace Tests\Feature;

use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class DatabaseSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_core_tables_exist(): void
    {
        $this->assertTrue(Schema::hasTable('users'));
        $this->assertTrue(Schema::hasTable('restaurants'));
        $this->assertTrue(Schema::hasTable('restaurant_members'));
        $this->assertTrue(Schema::hasTable('audit_logs'));
        $this->assertTrue(Schema::hasTable('personal_access_tokens'));
    }

    public function test_users_table_has_phase1_columns(): void
    {
        $this->assertTrue(Schema::hasColumns('users', [
            'id', 'name', 'email', 'phone', 'password', 'is_super_admin', 'status', 'email_verified_at', 'created_at', 'updated_at',
        ]));
    }

    public function test_restaurants_table_has_phase1_columns(): void
    {
        $this->assertTrue(Schema::hasColumns('restaurants', [
            'id', 'name', 'slug', 'description', 'logo_path', 'cover_path', 'phone', 'email', 'address',
            'status', 'timezone', 'currency', 'approved_at', 'created_at', 'updated_at', 'deleted_at',
        ]));
    }

    public function test_restaurant_members_table_has_phase1_columns(): void
    {
        $this->assertTrue(Schema::hasColumns('restaurant_members', [
            'id', 'restaurant_id', 'user_id', 'role', 'status', 'created_at', 'updated_at',
        ]));
    }

    public function test_notification_data_can_be_queried_by_restaurant_id(): void
    {
        $notificationId = (string) Str::uuid();
        $restaurantId = (string) Str::uuid();

        DB::table('notifications')->insert([
            'id' => $notificationId,
            'type' => 'App\\Notifications\\SubscriptionPaymentActivity',
            'notifiable_type' => User::class,
            'notifiable_id' => (string) Str::uuid(),
            'data' => json_encode(['restaurant_id' => $restaurantId], JSON_THROW_ON_ERROR),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->assertSame(
            $notificationId,
            DB::table('notifications')->where('data->restaurant_id', $restaurantId)->value('id'),
        );

        if (DB::getDriverName() !== 'sqlite') {
            $this->assertSame('json', Schema::getColumnType('notifications', 'data'));
        }
    }

    public function test_models_use_uuid_primary_keys(): void
    {
        $user = new User;
        $restaurant = new Restaurant;
        $member = new RestaurantMember;

        $this->assertFalse($user->getIncrementing());
        $this->assertSame('string', $user->getKeyType());
        $this->assertFalse($restaurant->getIncrementing());
        $this->assertSame('string', $restaurant->getKeyType());
        $this->assertFalse($member->getIncrementing());
        $this->assertSame('string', $member->getKeyType());
    }
}
