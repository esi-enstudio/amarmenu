<?php

namespace Tests\Feature\Restaurant;

use App\Enums\MemberRole;
use App\Enums\RestaurantStatus;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\MenuCategory;
use App\Models\MenuProduct;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\SubscriptionPayment;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RestaurantManagementTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsUser(User $user): array
    {
        $token = $user->createToken('bff')->plainTextToken;

        return ['Authorization' => 'Bearer '.$token];
    }

    public function test_non_admin_cannot_list_or_approve_or_suspend_restaurants(): void
    {
        $user = User::factory()->create(['is_super_admin' => false]);
        $restaurant = Restaurant::factory()->create();
        $headers = $this->actingAsUser($user);

        $this->getJson('/api/v1/restaurants', $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/approve", [], $headers)->assertStatus(403);
        $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/suspend", [], $headers)->assertStatus(403);
    }

    public function test_super_admin_can_approve_pending_restaurant(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->create(['status' => RestaurantStatus::Pending, 'approved_at' => null]);

        $response = $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/approve", [], $this->actingAsUser($admin));

        $response->assertOk()->assertJsonPath('data.status', RestaurantStatus::Active->value);
        $this->assertNotNull($response->json('data.approved_at'));
        $this->assertDatabaseHas('restaurants', ['id' => $restaurant->id, 'status' => RestaurantStatus::Active->value]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'restaurant.approved', 'entity_id' => $restaurant->id]);
    }

    public function test_super_admin_can_reject_and_suspend_restaurant(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $pending = Restaurant::factory()->create(['status' => RestaurantStatus::Pending]);
        $active = Restaurant::factory()->active()->create();

        $this->postJson("/api/v1/platform/restaurants/{$pending->id}/reject", [], $this->actingAsUser($admin))
            ->assertOk()->assertJsonPath('data.status', RestaurantStatus::Rejected->value);

        $this->postJson("/api/v1/platform/restaurants/{$active->id}/suspend", [], $this->actingAsUser($admin))
            ->assertOk()->assertJsonPath('data.status', RestaurantStatus::Suspended->value);
    }

    public function test_approving_non_pending_restaurant_returns_422(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $restaurant = Restaurant::factory()->active()->create();

        $this->postJson("/api/v1/platform/restaurants/{$restaurant->id}/approve", [], $this->actingAsUser($admin))
            ->assertStatus(422)
            ->assertJsonPath('errors.0.code', 'invalid_status_transition');
    }

    public function test_non_admin_cannot_delete_restaurant(): void
    {
        $user = User::factory()->create(['is_super_admin' => false]);
        $restaurant = Restaurant::factory()->active()->create();

        $this->deleteJson("/api/v1/platform/restaurants/{$restaurant->id}", [], $this->actingAsUser($user))
            ->assertForbidden();

        $this->assertDatabaseHas('restaurants', ['id' => $restaurant->id]);
    }

    public function test_super_admin_permanently_deletes_restaurant_and_all_related_data(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['is_super_admin' => true]);
        $owner = User::factory()->create();
        $plan = SubscriptionPlan::factory()->create();
        $restaurant = Restaurant::factory()->active()->create([
            'name' => 'Delete Me',
            'slug' => 'delete-me',
            'subscription_plan_id' => $plan->id,
            'logo_path' => 'restaurants/legacy-logo.png',
            'cover_path' => 'restaurants/legacy-cover.png',
        ]);

        Storage::disk('public')->put('restaurants/legacy-logo.png', 'logo');
        Storage::disk('public')->put('restaurants/legacy-cover.png', 'cover');
        Storage::disk('public')->put("restaurants/{$restaurant->id}/menu/dish.jpg", 'dish');
        Storage::disk('public')->put('restaurants/other-restaurant/menu/keep.jpg', 'keep');

        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);
        $category = MenuCategory::factory()->for($restaurant)->create();
        $product = MenuProduct::factory()->for($restaurant)->for($category, 'category')->create([
            'image_path' => "restaurants/{$restaurant->id}/menu/dish.jpg",
        ]);
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $cart = Cart::factory()->for($restaurant)->create(['restaurant_table_id' => $table->id]);
        CartItem::factory()->for($cart)->create(['menu_product_id' => $product->id]);
        $order = Order::factory()->for($restaurant)->create(['restaurant_table_id' => $table->id]);
        OrderItem::factory()->for($order)->for($restaurant)->create(['menu_product_id' => $product->id]);
        SubscriptionPayment::factory()->create([
            'restaurant_id' => $restaurant->id,
            'subscription_plan_id' => $plan->id,
        ]);
        AuditLog::create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $admin->id,
            'action' => 'restaurant.approved',
            'entity_type' => Restaurant::class,
            'entity_id' => $restaurant->id,
            'metadata' => null,
            'ip_address' => '127.0.0.1',
            'created_at' => now(),
        ]);

        $this->deleteJson("/api/v1/platform/restaurants/{$restaurant->id}", [], $this->actingAsUser($admin))
            ->assertOk()
            ->assertJsonPath('data.deleted', true);

        $this->assertDatabaseMissing('restaurants', ['id' => $restaurant->id]);
        $this->assertDatabaseMissing('restaurant_members', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('menu_categories', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('menu_products', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('restaurant_tables', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('carts', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('cart_items', ['cart_id' => $cart->id]);
        $this->assertDatabaseMissing('orders', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('order_items', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('subscription_payments', ['restaurant_id' => $restaurant->id]);
        $this->assertDatabaseMissing('audit_logs', [
            'action' => 'restaurant.approved',
            'entity_id' => $restaurant->id,
        ]);

        $this->assertDatabaseHas('audit_logs', [
            'restaurant_id' => null,
            'user_id' => $admin->id,
            'action' => 'restaurant.deleted',
            'entity_type' => Restaurant::class,
            'entity_id' => $restaurant->id,
        ]);
        $this->assertDatabaseMissing('users', ['id' => $owner->id]);
        $this->assertDatabaseHas('subscription_plans', ['id' => $plan->id]);

        Storage::disk('public')->assertMissing("restaurants/{$restaurant->id}/menu/dish.jpg");
        Storage::disk('public')->assertMissing('restaurants/legacy-logo.png');
        Storage::disk('public')->assertMissing('restaurants/legacy-cover.png');
        Storage::disk('public')->assertExists('restaurants/other-restaurant/menu/keep.jpg');
    }

    public function test_deleting_restaurant_keeps_users_with_other_restaurant_memberships(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $member = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();

        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $member->id,
            'role' => MemberRole::Manager,
            'status' => 'active',
        ]);
        RestaurantMember::factory()->create([
            'restaurant_id' => $otherRestaurant->id,
            'user_id' => $member->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);

        $this->deleteJson("/api/v1/platform/restaurants/{$restaurant->id}", [], $this->actingAsUser($admin))
            ->assertOk();

        $this->assertDatabaseHas('users', ['id' => $member->id]);
    }

    public function test_deleted_restaurant_owner_email_and_phone_can_register_again(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $owner = User::factory()->create([
            'email' => 'sherali@example.com',
            'phone' => '01911626293',
        ]);
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);

        $this->deleteJson("/api/v1/platform/restaurants/{$restaurant->id}", [], $this->actingAsUser($admin))
            ->assertOk();

        $this->assertDatabaseMissing('users', ['email' => 'sherali@example.com']);
        $this->assertDatabaseMissing('users', ['phone' => '01911626293']);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Sher ali',
            'email' => 'sherali@example.com',
            'phone' => '01911626293',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Sherali Kitchen',
            'restaurant_slug' => 'sherali-kitchen',
        ])->assertCreated();
    }

    public function test_super_admin_restaurant_list_is_dynamic_and_ordered_by_registration(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $older = Restaurant::factory()->create(['name' => 'Older Restaurant']);
        $newer = Restaurant::factory()->create(['name' => 'Newer Restaurant']);
        $older->forceFill(['created_at' => now()->subDays(2)])->save();
        $newer->forceFill(['created_at' => now()->subDay()])->save();

        $response = $this->getJson('/api/v1/restaurants', $this->actingAsUser($admin));

        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $newer->id)
            ->assertJsonPath('data.0.created_at', $newer->created_at?->toJSON())
            ->assertJsonPath('data.1.id', $older->id)
            ->assertJsonPath('meta.has_more', false);

        $this->assertNotNull($response->json('data.0.created_at'));
    }

    public function test_super_admin_restaurant_list_uses_status_filter_and_cursor_pagination(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $created = [];
        foreach (range(1, 5) as $index) {
            $restaurant = Restaurant::factory()->create([
                'name' => sprintf('Restaurant %02d', $index),
                'status' => $index % 2 === 0 ? RestaurantStatus::Active : RestaurantStatus::Pending,
            ]);
            $restaurant->forceFill(['created_at' => now()->subDays(6 - $index)])->save();
            $created[] = $restaurant;
        }

        $headers = $this->actingAsUser($admin);
        $first = $this->getJson('/api/v1/restaurants?per_page=2', $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $created[4]->id)
            ->assertJsonPath('data.1.id', $created[3]->id)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.has_more', true);
        $next = $first->json('meta.next_cursor');
        $this->assertIsString($next);

        $second = $this->getJson('/api/v1/restaurants?per_page=2&cursor='.urlencode($next), $headers)
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $created[2]->id)
            ->assertJsonPath('meta.has_more', true);
        $previous = $second->json('meta.prev_cursor');
        $this->assertIsString($previous);

        $this->getJson('/api/v1/restaurants?per_page=2&cursor='.urlencode($previous), $headers)
            ->assertOk()
            ->assertJsonPath('data.0.id', $created[4]->id);
        $this->getJson('/api/v1/restaurants?per_page=2&cursor=malformed', $headers)
            ->assertOk()
            ->assertJsonPath('data.0.id', $created[4]->id);
        $this->getJson('/api/v1/restaurants?status=pending&per_page=10', $headers)
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.status', RestaurantStatus::Pending->value);
    }

    public function test_platform_overview_returns_server_side_counts_and_recent_restaurants(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $pending = Restaurant::factory()->create(['status' => RestaurantStatus::Pending]);
        $active = Restaurant::factory()->active()->create();
        Restaurant::factory()->create(['status' => RestaurantStatus::Suspended]);

        $this->getJson('/api/v1/platform/overview', $this->actingAsUser($admin))
            ->assertOk()
            ->assertJsonPath('data.total_restaurants', 3)
            ->assertJsonPath('data.restaurant_counts.pending', 1)
            ->assertJsonPath('data.restaurant_counts.active', 1)
            ->assertJsonPath('data.restaurant_counts.suspended', 1)
            ->assertJsonPath('data.restaurant_counts.rejected', 0)
            ->assertJsonPath('data.total_users', 1)
            ->assertJsonPath('data.pending_payments', 0)
            ->assertJsonCount(3, 'data.recent_restaurants');

        $nonAdmin = User::factory()->create(['is_super_admin' => false]);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/platform/overview', $this->actingAsUser($nonAdmin))->assertForbidden();
    }

    public function test_super_admin_restaurant_list_shows_registered_owner_contact(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Owner Name',
            'email' => 'owner@example.com',
            'phone' => '01700000000',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'restaurant_name' => 'Food Corner',
            'restaurant_slug' => 'food-corner',
        ])->assertCreated();

        $this->getJson('/api/v1/restaurants', $this->actingAsUser($admin))
            ->assertOk()
            ->assertJsonPath('data.0.phone', '01700000000')
            ->assertJsonPath('data.0.email', 'owner@example.com');
    }

    public function test_owner_can_patch_own_restaurant_but_not_anothers(): void
    {
        $owner = User::factory()->create();
        $own = Restaurant::factory()->active()->create(['name' => 'Own']);
        $other = Restaurant::factory()->active()->create(['name' => 'Other']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $own->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);
        $headers = $this->actingAsUser($owner);

        $this->patchJson("/api/v1/restaurants/{$own->id}", ['name' => 'Own Updated'], $headers)
            ->assertOk()->assertJsonPath('data.name', 'Own Updated');

        $this->patchJson("/api/v1/restaurants/{$other->id}", ['name' => 'Hacked'], $headers)
            ->assertStatus(403);

        $this->assertDatabaseHas('restaurants', ['id' => $other->id, 'name' => 'Other']);
    }

    public function test_owner_can_upload_replace_and_remove_logo_and_cover(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create(['slug' => 'branded-bites']);
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);
        $headers = $this->actingAsUser($owner);

        $logoPath = "restaurants/{$restaurant->id}/branding/logo.jpg";
        $coverPath = "restaurants/{$restaurant->id}/branding/cover.jpg";
        Storage::disk('public')->put($logoPath, 'legacy');
        Storage::disk('public')->put($coverPath, 'legacy');

        $created = $this->post("/api/v1/restaurants/{$restaurant->id}", [
            '_method' => 'PATCH',
            'logo' => UploadedFile::fake()->image('logo.png', 300, 300),
            'cover' => UploadedFile::fake()->image('banner.jpg', 1200, 400),
        ], $headers)->assertOk();

        $firstLogo = $created->json('data.logo_path');
        $firstCover = $created->json('data.cover_path');
        $this->assertIsString($firstLogo);
        $this->assertIsString($firstCover);
        $this->assertStringStartsWith("restaurants/{$restaurant->id}/branding/", $firstLogo);
        $this->assertStringStartsWith("restaurants/{$restaurant->id}/branding/", $firstCover);
        $this->assertStringEndsWith('.jpg', $firstLogo);
        $this->assertStringEndsWith('.jpg', $firstCover);
        Storage::disk('public')->assertExists($firstLogo);
        Storage::disk('public')->assertExists($firstCover);

        $this->getJson("/api/v1/restaurants/{$restaurant->slug}/menu")
            ->assertOk()
            ->assertJsonPath('data.restaurant.logo_path', $firstLogo)
            ->assertJsonPath('data.restaurant.cover_path', $firstCover);

        $updated = $this->post("/api/v1/restaurants/{$restaurant->id}", [
            '_method' => 'PATCH',
            'logo' => UploadedFile::fake()->image('new-logo.png', 200, 200),
            'remove_cover' => '1',
        ], $headers)->assertOk();

        $secondLogo = $updated->json('data.logo_path');
        $this->assertIsString($secondLogo);
        $this->assertNotSame($firstLogo, $secondLogo);
        $this->assertNull($updated->json('data.cover_path'));
        Storage::disk('public')->assertMissing($firstLogo);
        Storage::disk('public')->assertMissing($firstCover);
        Storage::disk('public')->assertExists($secondLogo);

        $this->post("/api/v1/restaurants/{$restaurant->id}", [
            '_method' => 'PATCH',
            'remove_logo' => '1',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.logo_path', null);

        Storage::disk('public')->assertMissing($secondLogo);
        $this->assertDatabaseHas('restaurants', [
            'id' => $restaurant->id,
            'logo_path' => null,
            'cover_path' => null,
        ]);
    }

    public function test_restaurant_branding_uploads_are_validated(): void
    {
        Storage::fake('public');
        $owner = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $owner->id,
            'role' => MemberRole::Owner,
            'status' => 'active',
        ]);
        $headers = $this->actingAsUser($owner);

        $this->post("/api/v1/restaurants/{$restaurant->id}", [
            '_method' => 'PATCH',
            'logo' => UploadedFile::fake()->create('logo.txt', 10, 'text/plain'),
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'logo');

        $this->post("/api/v1/restaurants/{$restaurant->id}", [
            '_method' => 'PATCH',
            'cover' => UploadedFile::fake()->image('banner.jpg')->size(6000),
        ], $headers)
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'cover')
            ->assertJsonPath('errors.0.message', 'The image is too large. Maximum allowed size is 5 MB.');

        $this->assertDatabaseHas('restaurants', [
            'id' => $restaurant->id,
            'logo_path' => null,
            'cover_path' => null,
        ]);
    }

    public function test_non_owner_cannot_upload_restaurant_branding(): void
    {
        Storage::fake('public');
        $member = User::factory()->create();
        $restaurant = Restaurant::factory()->active()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $member->id,
            'role' => MemberRole::Cashier,
            'status' => 'active',
        ]);

        $this->post("/api/v1/restaurants/{$restaurant->id}", [
            '_method' => 'PATCH',
            'logo' => UploadedFile::fake()->image('logo.jpg'),
        ], $this->actingAsUser($member))->assertForbidden();

        $this->assertDatabaseHas('restaurants', [
            'id' => $restaurant->id,
            'logo_path' => null,
        ]);
    }

    public function test_public_slug_suggestion_generates_slug_from_restaurant_name(): void
    {
        $this->getJson('/api/v1/public/restaurant-slug?name=Food Corner')
            ->assertOk()
            ->assertJsonPath('data.slug', 'food-corner');
    }

    public function test_public_slug_suggestion_appends_counter_for_existing_and_trashed_slugs(): void
    {
        Restaurant::factory()->create(['slug' => 'food-corner']);
        Restaurant::factory()->create(['slug' => 'food-corner-2']);
        $trashed = Restaurant::factory()->create(['slug' => 'food-corner-3']);
        $trashed->delete();

        $this->getJson('/api/v1/public/restaurant-slug?name=Food Corner')
            ->assertOk()
            ->assertJsonPath('data.slug', 'food-corner-4');
    }

    public function test_public_slug_suggestion_validates_restaurant_name(): void
    {
        $this->getJson('/api/v1/public/restaurant-slug')
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'validation_error')
            ->assertJsonPath('errors.0.field', 'name');
    }

    public function test_public_slug_lookup_returns_safe_fields_and_404_for_unknown(): void
    {
        Restaurant::factory()->active()->create([
            'name' => 'Public R',
            'slug' => 'public-r',
            'phone' => '01700',
        ]);

        $response = $this->getJson('/api/v1/restaurants/public-r');
        $response->assertOk()
            ->assertJsonPath('data.slug', 'public-r')
            ->assertJsonPath('data.name', 'Public R')
            ->assertJsonMissingPath('data.is_super_admin');

        $this->getJson('/api/v1/restaurants/nope')->assertStatus(404)->assertJsonPath('errors.0.code', 'not_found');
    }
}
