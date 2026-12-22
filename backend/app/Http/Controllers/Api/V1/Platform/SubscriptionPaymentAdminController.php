<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Enums\SubscriptionPaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\RejectSubscriptionPaymentRequest;
use App\Http\Requests\VerifySubscriptionPaymentRequest;
use App\Http\Resources\SubscriptionPaymentResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\SubscriptionPayment;
use App\Support\ApiResponse;
use App\Support\Pagination\CursorPagination;
use App\Support\SubscriptionPaymentNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SubscriptionPaymentAdminController extends Controller
{
    public function __construct(private readonly SubscriptionPaymentNotifier $paymentNotifier) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $perPage = CursorPagination::resolvePerPage($request);
        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $query = SubscriptionPayment::query()
            ->with(['restaurant', 'plan', 'reviewer'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $status = trim((string) $request->query('status', ''));
        if (in_array($status, ['pending', 'verified', 'rejected'], true)) {
            $query->where('status', $status);
        }

        $search = trim((string) $request->query('q', ''));
        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder->where('transaction_id', 'like', "%{$search}%")
                    ->orWhere('sender_reference', 'like', "%{$search}%")
                    ->orWhereHas('restaurant', fn ($restaurantQuery) => $restaurantQuery->where('name', 'like', "%{$search}%"));
            });
        }

        $total = $request->boolean('include_total') ? (clone $query)->count() : null;
        $paginator = $query->cursorPaginate($perPage, ['*'], 'cursor', $cursor);
        $meta = CursorPagination::meta($paginator);
        if ($total !== null) {
            $meta['total'] = $total;
        }

        return ApiResponse::success(
            SubscriptionPaymentResource::collection($paginator)->resolve(),
            $meta,
        );
    }

    public function verify(VerifySubscriptionPaymentRequest $request, SubscriptionPayment $payment): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);
        $payment->load(['restaurant', 'plan', 'reviewer']);

        $currentStatus = $this->statusValue($payment);
        if ($currentStatus !== SubscriptionPaymentStatus::Pending->value) {
            return ApiResponse::error(
                'invalid_status_transition',
                "Cannot verify a payment that is {$currentStatus}.",
                422
            );
        }

        $plan = $payment->plan;
        if (! $plan) {
            return ApiResponse::error('missing_plan', 'The payment is not linked to a subscription plan.', 422);
        }

        $data = $request->validated();

        $paymentNotifier = $this->paymentNotifier;
        $paymentId = $payment->id;
        $verified = DB::transaction(function () use ($request, $paymentId, $plan, $data, $paymentNotifier): bool {
            $payment = SubscriptionPayment::query()
                ->whereKey($paymentId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($this->statusValue($payment) !== SubscriptionPaymentStatus::Pending->value) {
                return false;
            }

            $payment->load(['restaurant', 'plan']);
            $restaurant = $payment->restaurant;
            $base = $restaurant->subscription_expires_at && $restaurant->subscription_expires_at->isFuture()
                ? $restaurant->subscription_expires_at->copy()
                : now();
            $expiresAt = match ($plan->billing_period) {
                'monthly' => $base->copy()->addMonthNoOverflow(),
                'yearly' => $base->copy()->addYearNoOverflow(),
                default => null,
            };

            $payment->status = SubscriptionPaymentStatus::Verified;
            $payment->review_notes = $data['notes'] ?? null;
            $payment->rejection_reason = null;
            $payment->reviewed_by = $request->user()?->id;
            $payment->reviewed_at = now();
            $payment->save();

            $restaurant->subscription_plan_id = $plan->id;
            $restaurant->subscription_expires_at = $expiresAt;
            $restaurant->save();

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'subscription_payment.verified',
                'entity_type' => SubscriptionPayment::class,
                'entity_id' => $payment->id,
                'metadata' => [
                    'plan_id' => $plan->id,
                    'transaction_id' => $payment->transaction_id,
                    'expires_at' => $expiresAt?->toJSON(),
                ],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            $paymentNotifier->verified($restaurant, $payment);

            return true;
        });

        if (! $verified) {
            $currentStatus = $this->statusValue($payment->fresh());

            return ApiResponse::error(
                'invalid_status_transition',
                "Cannot verify a payment that is {$currentStatus}.",
                422
            );
        }

        return ApiResponse::success(
            new SubscriptionPaymentResource($payment->fresh()->load(['restaurant', 'plan', 'reviewer']))
        );
    }

    public function reject(RejectSubscriptionPaymentRequest $request, SubscriptionPayment $payment): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);
        $payment->load(['restaurant', 'plan', 'reviewer']);

        $currentStatus = $this->statusValue($payment);
        if ($currentStatus !== SubscriptionPaymentStatus::Pending->value) {
            return ApiResponse::error(
                'invalid_status_transition',
                "Cannot reject a payment that is {$currentStatus}.",
                422
            );
        }

        $data = $request->validated();

        $paymentNotifier = $this->paymentNotifier;
        $paymentId = $payment->id;
        $rejected = DB::transaction(function () use ($request, $paymentId, $data, $paymentNotifier): bool {
            $payment = SubscriptionPayment::query()
                ->whereKey($paymentId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($this->statusValue($payment) !== SubscriptionPaymentStatus::Pending->value) {
                return false;
            }

            $payment->status = SubscriptionPaymentStatus::Rejected;
            $payment->rejection_reason = $data['reason'];
            $payment->reviewed_by = $request->user()?->id;
            $payment->reviewed_at = now();
            $payment->save();

            AuditLog::create([
                'restaurant_id' => $payment->restaurant_id,
                'user_id' => $request->user()?->id,
                'action' => 'subscription_payment.rejected',
                'entity_type' => SubscriptionPayment::class,
                'entity_id' => $payment->id,
                'metadata' => [
                    'transaction_id' => $payment->transaction_id,
                    'reason' => $data['reason'],
                ],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            $paymentNotifier->rejected($payment->restaurant, $payment);

            return true;
        });

        if (! $rejected) {
            $currentStatus = $this->statusValue($payment->fresh());

            return ApiResponse::error(
                'invalid_status_transition',
                "Cannot reject a payment that is {$currentStatus}.",
                422
            );
        }

        return ApiResponse::success(
            new SubscriptionPaymentResource($payment->fresh()->load(['restaurant', 'plan', 'reviewer']))
        );
    }

    private function statusValue(SubscriptionPayment $payment): string
    {
        $status = $payment->status;

        return $status instanceof SubscriptionPaymentStatus ? $status->value : (string) $status;
    }
}
