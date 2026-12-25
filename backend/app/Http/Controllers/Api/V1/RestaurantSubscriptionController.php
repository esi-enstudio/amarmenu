<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSubscriptionPaymentRequest;
use App\Http\Resources\SubscriptionPaymentResource;
use App\Http\Resources\SubscriptionPlanResource;
use App\Models\AuditLog;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\SubscriptionPayment;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Notifications\SubscriptionPaymentSubmitted;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\Pagination\CursorPagination;
use App\Support\Permissions\Permission;
use App\Support\SubscriptionPaymentNotifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RestaurantSubscriptionController extends Controller
{
    public function __construct(private readonly SubscriptionPaymentNotifier $paymentNotifier) {}

    public function show(Request $request, Restaurant $restaurant): JsonResponse
    {
        $planVersion = CacheVersion::version('plans:image_limits');
        $restaurantMeta = CacheVersion::remember(
            "restaurant:{$restaurant->id}:subscription",
            "show:{$planVersion}",
            static function () use ($restaurant): array {
                $restaurant->load('subscriptionPlan');

                return [
                    'plan' => $restaurant->subscriptionPlan
                        ? (new SubscriptionPlanResource($restaurant->subscriptionPlan))->resolve()
                        : null,
                    'expires_at' => $restaurant->subscription_expires_at?->toISOString(),
                ];
            },
        );

        $plans = CacheVersion::remember('plans:image_limits', 'active_list', static function (): array {
            $plans = SubscriptionPlan::query()
                ->active()
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get();

            return SubscriptionPlanResource::collection($plans)->resolve();
        });

        $setting = PlatformSetting::current();
        $user = $request->user();
        $canManage = $user !== null && $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MANAGE);

        return ApiResponse::success([
            'plan' => is_array($restaurantMeta) ? ($restaurantMeta['plan'] ?? null) : null,
            'expires_at' => is_array($restaurantMeta) ? ($restaurantMeta['expires_at'] ?? null) : null,
            'plans' => is_array($plans) ? $plans : [],
            'payment_accounts' => $canManage ? $this->paymentAccounts($setting) : null,
        ]);
    }

    public function payments(Request $request, Restaurant $restaurant): JsonResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MANAGE)) {
            return ApiResponse::error('forbidden', 'This action is unauthorized.', 403);
        }

        $perPage = CursorPagination::resolvePerPage($request, 10);
        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);

        $paginator = $restaurant->subscriptionPayments()
            ->with(['restaurant', 'plan', 'reviewer'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            SubscriptionPaymentResource::collection($paginator)->resolve(),
            CursorPagination::meta($paginator),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function paymentAccounts(PlatformSetting $setting): array
    {
        $bankDetails = [
            $setting->bank_name,
            $setting->bank_account_name,
            $setting->bank_account_number,
            $setting->bank_branch,
            $setting->routing_number,
        ];
        $hasBankDetails = collect($bankDetails)->contains(fn (?string $value): bool => $value !== null && $value !== '');

        return [
            'bkash' => $setting->bkash_number !== null && $setting->bkash_number !== ''
                ? ['account_number' => $setting->bkash_number]
                : null,
            'nagad' => $setting->nagad_number !== null && $setting->nagad_number !== ''
                ? ['account_number' => $setting->nagad_number]
                : null,
            'bank_transfer' => $hasBankDetails
                ? [
                    'bank_name' => $setting->bank_name,
                    'account_name' => $setting->bank_account_name,
                    'account_number' => $setting->bank_account_number,
                    'branch' => $setting->bank_branch,
                    'routing_number' => $setting->routing_number,
                ]
                : null,
            'payment_instructions' => $setting->payment_instructions,
        ];
    }

    public function storePayment(StoreSubscriptionPaymentRequest $request, Restaurant $restaurant): JsonResponse
    {
        $user = $request->user();
        if (! $user || ! $user->hasRestaurantPermission($restaurant, Permission::RESTAURANT_MANAGE)) {
            return ApiResponse::error('forbidden', 'This action is unauthorized.', 403);
        }

        $data = $request->validated();
        $plan = SubscriptionPlan::query()
            ->active()
            ->find($data['subscription_plan_id']);

        if (! $plan) {
            return ApiResponse::error('validation_error', 'Selected plan is not available.', 422, 'subscription_plan_id');
        }

        $planAmount = number_format((float) $plan->price, 2, '.', '');
        $submittedAmount = number_format((float) $data['amount'], 2, '.', '');

        if ($submittedAmount !== $planAmount) {
            return ApiResponse::error('validation_error', 'Payment amount must match the selected plan price.', 422, 'amount');
        }

        $paymentNotifier = $this->paymentNotifier;
        $payment = DB::transaction(function () use ($request, $restaurant, $plan, $planAmount, $data, $paymentNotifier): SubscriptionPayment {
            $payment = SubscriptionPayment::create([
                'restaurant_id' => $restaurant->id,
                'subscription_plan_id' => $plan->id,
                'method' => $data['method'],
                'transaction_id' => $data['transaction_id'],
                'sender_reference' => $data['sender_reference'],
                'amount' => $planAmount,
                'currency' => $plan->currency ?? $restaurant->currency ?? 'BDT',
                'status' => 'pending',
                'notes' => $data['notes'] ?? null,
            ]);

            AuditLog::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $request->user()?->id,
                'action' => 'subscription_payment.submitted',
                'entity_type' => SubscriptionPayment::class,
                'entity_id' => $payment->id,
                'metadata' => [
                    'plan_id' => $plan->id,
                    'method' => $payment->method,
                    'transaction_id' => $payment->transaction_id,
                    'amount' => (string) $payment->amount,
                ],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            $payment->load('plan');
            $paymentNotifier->submitted($restaurant, $payment);
            User::query()
                ->where('is_super_admin', true)
                ->get()
                ->each(function (User $admin) use ($request, $restaurant, $payment): void {
                    $submitter = $request->user();
                    if ($submitter instanceof User) {
                        $admin->notify(new SubscriptionPaymentSubmitted($restaurant, $payment, $submitter));
                    }
                });

            return $payment;
        });

        return ApiResponse::success(
            new SubscriptionPaymentResource($payment->fresh()->load(['restaurant', 'plan', 'reviewer'])),
            null,
            201
        );
    }
}
