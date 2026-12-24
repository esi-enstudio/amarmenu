<?php

namespace App\Support\Realtime;

use App\Enums\MemberStatus;
use App\Enums\RealtimeEventType;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\User;
use Illuminate\Contracts\Broadcasting\Factory as BroadcastingFactory;
use LogicException;

class RealtimeAccessRevoker
{
    public function __construct(
        private readonly RealtimeOutboxWriter $outboxWriter,
        private readonly BroadcastingFactory $broadcasting,
    ) {}

    public function recordMembershipRevocation(RestaurantMember $membership, string $auditLogId): void
    {
        $restaurant = Restaurant::withTrashed()->findOrFail($membership->restaurant_id);

        $this->outboxWriter->record(
            $restaurant,
            RealtimeEventType::StaffAccessRevoked,
            "staff_access_revoked:membership:{$auditLogId}",
            'staff_user',
            $membership->user_id,
        );
    }

    public function recordUserSuspension(User $user, string $auditLogId): void
    {
        $memberships = $user->memberships()
            ->where('status', MemberStatus::Active->value)
            ->with(['restaurant' => fn ($query) => $query->withTrashed()])
            ->orderBy('id')
            ->get();

        foreach ($memberships as $membership) {
            $restaurant = $membership->restaurant;
            if (! $restaurant instanceof Restaurant) {
                throw new LogicException('An active staff membership has no restaurant.');
            }

            $this->outboxWriter->record(
                $restaurant,
                RealtimeEventType::StaffAccessRevoked,
                "staff_access_revoked:user:{$auditLogId}:membership:{$membership->id}",
                'staff_user',
                $user->id,
            );
        }
    }

    public function terminateUserConnections(string $userId): void
    {
        $broadcaster = $this->broadcasting->connection('reverb');
        if (! method_exists($broadcaster, 'getPusher')) {
            throw new LogicException('The configured realtime broadcaster cannot terminate user connections.');
        }

        $pusher = $broadcaster->getPusher();
        if (! is_object($pusher) || ! method_exists($pusher, 'terminateUserConnections')) {
            throw new LogicException('The configured realtime transport does not support user connection termination.');
        }

        $pusher->terminateUserConnections($userId);
    }
}
