<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $orphanIds = DB::table('users')
            ->where('is_super_admin', false)
            ->whereNotExists(function ($query): void {
                $query->select(DB::raw(1))
                    ->from('restaurant_members')
                    ->whereColumn('restaurant_members.user_id', 'users.id');
            })
            ->pluck('id')
            ->all();

        if ($orphanIds === []) {
            return;
        }

        DB::table('notifications')
            ->where('notifiable_type', User::class)
            ->whereIn('notifiable_id', $orphanIds)
            ->delete();
        DB::table('personal_access_tokens')
            ->where('tokenable_type', User::class)
            ->whereIn('tokenable_id', $orphanIds)
            ->delete();
        DB::table('users')->whereIn('id', $orphanIds)->delete();
    }

    public function down(): void
    {
        // Deleted orphaned users cannot be restored.
    }
};
