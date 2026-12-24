<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MemberRole;
use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

class RestaurantNotificationController extends Controller
{
    private const NOTIFICATION_TYPES = [
        'subscription_payment.submitted',
        'subscription_payment.verified',
        'subscription_payment.rejected',
        'subscription.renewal_reminder',
        'order.placed',
    ];

    public function index(Request $request, Restaurant $restaurant): JsonResponse
    {
        if ($error = $this->ownerAccessError($request)) {
            return $error;
        }

        $user = $request->user();
        $limit = min(50, max(1, (int) $request->query('limit', 20)));
        $notificationQuery = $user->notifications()
            ->where('data->restaurant_id', $restaurant->id)
            ->whereIn('data->type', self::NOTIFICATION_TYPES);

        $items = (clone $notificationQuery)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (DatabaseNotification $notification): array => $this->serialize($notification))
            ->all();

        $unreadCount = $user->unreadNotifications()
            ->where('data->restaurant_id', $restaurant->id)
            ->whereIn('data->type', self::NOTIFICATION_TYPES)
            ->count();

        return ApiResponse::success([
            'items' => $items,
            'unread_count' => $unreadCount,
        ], ['unread_count' => $unreadCount]);
    }

    public function markRead(Request $request, Restaurant $restaurant, string $notification): JsonResponse
    {
        if ($error = $this->ownerAccessError($request)) {
            return $error;
        }

        $record = $request->user()->notifications()
            ->whereKey($notification)
            ->where('data->restaurant_id', $restaurant->id)
            ->whereIn('data->type', self::NOTIFICATION_TYPES)
            ->first();

        if (! $record) {
            return ApiResponse::error('not_found', 'Notification not found.', 404);
        }

        if ($record->read_at === null) {
            $record->markAsRead();
        }

        $unreadCount = $request->user()->unreadNotifications()
            ->where('data->restaurant_id', $restaurant->id)
            ->whereIn('data->type', self::NOTIFICATION_TYPES)
            ->count();

        return ApiResponse::success([
            'notification' => $this->serialize($record),
            'unread_count' => $unreadCount,
        ]);
    }

    public function markAllRead(Request $request, Restaurant $restaurant): JsonResponse
    {
        if ($error = $this->ownerAccessError($request)) {
            return $error;
        }

        $request->user()->unreadNotifications()
            ->where('data->restaurant_id', $restaurant->id)
            ->whereIn('data->type', self::NOTIFICATION_TYPES)
            ->update(['read_at' => now()]);

        return ApiResponse::success(['unread_count' => 0]);
    }

    private function ownerAccessError(Request $request): ?JsonResponse
    {
        $membership = $request->attributes->get('currentMembership');
        if (! $request->user() instanceof User
            || ! $membership instanceof RestaurantMember
            || $membership->role !== MemberRole::Owner
        ) {
            return ApiResponse::error('forbidden', 'This action is unauthorized.', 403);
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(DatabaseNotification $notification): array
    {
        $data = is_array($notification->data) ? $notification->data : [];

        return [
            'id' => $notification->id,
            'type' => (string) ($data['type'] ?? 'subscription_payment.update'),
            'restaurant_id' => $data['restaurant_id'] ?? null,
            'restaurant_name' => $data['restaurant_name'] ?? null,
            'payment_id' => $data['payment_id'] ?? null,
            'plan_name' => $data['plan_name'] ?? null,
            'amount' => $data['amount'] ?? null,
            'currency' => $data['currency'] ?? null,
            'method' => $data['method'] ?? null,
            'transaction_id' => $data['transaction_id'] ?? null,
            'review_notes' => $data['review_notes'] ?? null,
            'rejection_reason' => $data['rejection_reason'] ?? null,
            'order_id' => $data['order_id'] ?? null,
            'order_number' => $data['order_number'] ?? null,
            'fulfillment_type' => $data['fulfillment_type'] ?? null,
            'table_name' => $data['table_name'] ?? null,
            'customer_name' => $data['customer_name'] ?? null,
            'items_count' => $data['items_count'] ?? null,
            'total' => $data['total'] ?? null,
            'status' => $data['status'] ?? null,
            'placed_at' => $data['placed_at'] ?? null,
            'submitted_at' => $data['submitted_at'] ?? null,
            'reviewed_at' => $data['reviewed_at'] ?? null,
            'subscription_expires_at' => $data['subscription_expires_at'] ?? null,
            'days_remaining' => $data['days_remaining'] ?? null,
            'reminder_key' => $data['reminder_key'] ?? null,
            'created_at' => $notification->created_at?->toIso8601String(),
            'read_at' => $notification->read_at?->toIso8601String(),
        ];
    }
}
