<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

class PlatformNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $user = $request->user();
        $limit = min(50, max(1, (int) $request->query('limit', 20)));

        $items = $user->notifications()
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (DatabaseNotification $notification): array => $this->serialize($notification))
            ->all();

        $unreadCount = $user->unreadNotifications()->count();

        return ApiResponse::success([
            'items' => $items,
            'unread_count' => $unreadCount,
        ], ['unread_count' => $unreadCount]);
    }

    public function markRead(Request $request, string $notification): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $record = $request->user()->notifications()->whereKey($notification)->first();
        if (! $record) {
            return ApiResponse::error('not_found', 'Notification not found.', 404);
        }

        if ($record->read_at === null) {
            $record->markAsRead();
        }

        return ApiResponse::success([
            'notification' => $this->serialize($record),
            'unread_count' => $request->user()->unreadNotifications()->count(),
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return ApiResponse::success(['unread_count' => 0]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(DatabaseNotification $notification): array
    {
        $data = is_array($notification->data) ? $notification->data : [];

        return [
            'id' => $notification->id,
            'type' => (string) ($data['type'] ?? 'platform.notification'),
            'restaurant_id' => $data['restaurant_id'] ?? null,
            'restaurant_name' => $data['restaurant_name'] ?? null,
            'restaurant_slug' => $data['restaurant_slug'] ?? null,
            'owner_name' => $data['owner_name'] ?? null,
            'owner_email' => $data['owner_email'] ?? null,
            'owner_phone' => $data['owner_phone'] ?? null,
            'registered_at' => $data['registered_at'] ?? null,
            'payment_id' => $data['payment_id'] ?? null,
            'plan_name' => $data['plan_name'] ?? null,
            'amount' => $data['amount'] ?? null,
            'currency' => $data['currency'] ?? null,
            'method' => $data['method'] ?? null,
            'transaction_id' => $data['transaction_id'] ?? null,
            'sender_reference' => $data['sender_reference'] ?? null,
            'submitted_at' => $data['submitted_at'] ?? null,
            'created_at' => $notification->created_at?->toIso8601String(),
            'read_at' => $notification->read_at?->toIso8601String(),
        ];
    }
}
