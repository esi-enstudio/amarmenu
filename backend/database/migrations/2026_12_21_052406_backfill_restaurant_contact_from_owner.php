<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $owners = DB::table('restaurant_members')
            ->join('users', 'users.id', '=', 'restaurant_members.user_id')
            ->where('restaurant_members.role', 'owner')
            ->where('restaurant_members.status', 'active')
            ->select('restaurant_members.restaurant_id', 'users.phone', 'users.email')
            ->get();

        foreach ($owners as $owner) {
            $restaurant = DB::table('restaurants')
                ->where('id', $owner->restaurant_id)
                ->first(['id', 'phone', 'email']);

            if (! $restaurant) {
                continue;
            }

            $updates = [];
            if (($restaurant->phone === null || $restaurant->phone === '') && is_string($owner->phone) && $owner->phone !== '') {
                $updates['phone'] = $owner->phone;
            }
            if (($restaurant->email === null || $restaurant->email === '') && is_string($owner->email) && $owner->email !== '') {
                $updates['email'] = $owner->email;
            }

            if ($updates !== []) {
                DB::table('restaurants')->where('id', $owner->restaurant_id)->update($updates);
            }
        }
    }

    public function down(): void
    {
        // Backfilled contact data is not removed on rollback.
    }
};
