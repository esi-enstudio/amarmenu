<?php

namespace App\Http\Controllers\Api\V1\Platform;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSubscriptionPlanRequest;
use App\Http\Requests\UpdateSubscriptionPlanRequest;
use App\Http\Resources\SubscriptionPlanResource;
use App\Models\AuditLog;
use App\Models\Restaurant;
use App\Models\SubscriptionPlan;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\PlanFeatures;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SubscriptionPlanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        $payload = CacheVersion::remember('plans:image_limits', 'admin_list', static function (): array {
            $plans = SubscriptionPlan::query()
                ->withCount('restaurants')
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get();

            return SubscriptionPlanResource::collection($plans)->resolve();
        });

        return ApiResponse::success(is_array($payload) ? $payload : []);
    }

    public function store(StoreSubscriptionPlanRequest $request): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);
        $data = $request->validated();

        $slugSource = isset($data['slug']) && $data['slug'] !== '' ? $data['slug'] : $data['name'];
        $data['slug'] = isset($data['slug']) && $data['slug'] !== ''
            ? $data['slug']
            : $this->uniqueSlug($slugSource);
        $data['description'] = $data['description'] ?? null;
        $data['price'] = $data['price'] ?? 0;
        $data['currency'] = $data['currency'] ?? 'BDT';
        $data['billing_period'] = $data['billing_period'] ?? 'monthly';
        $data['max_images_per_product'] = $data['max_images_per_product'] ?? 1;
        $data['features'] = $data['features'] ?? [];
        $data['feature_flags'] = PlanFeatures::resolve($data['feature_flags'] ?? null);
        $data['is_active'] = $data['is_active'] ?? true;
        $data['sort_order'] = $data['sort_order'] ?? 0;

        $plan = DB::transaction(function () use ($request, $data): SubscriptionPlan {
            $plan = SubscriptionPlan::create($data);

            AuditLog::create([
                'restaurant_id' => null,
                'user_id' => $request->user()?->id,
                'action' => 'subscription_plan.created',
                'entity_type' => SubscriptionPlan::class,
                'entity_id' => $plan->id,
                'metadata' => [
                    'name' => $plan->name,
                    'slug' => $plan->slug,
                    'price' => (string) $plan->price,
                ],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);

            return $plan;
        });

        return ApiResponse::success(new SubscriptionPlanResource($plan), null, 201);
    }

    public function update(UpdateSubscriptionPlanRequest $request, SubscriptionPlan $plan): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);
        $data = $request->validated();

        if (array_key_exists('features', $data) && $data['features'] === null) {
            $data['features'] = [];
        }

        if (array_key_exists('feature_flags', $data)) {
            $provided = is_array($data['feature_flags']) ? $data['feature_flags'] : [];
            $data['feature_flags'] = PlanFeatures::resolve(array_merge(
                PlanFeatures::resolve($plan->feature_flags),
                $provided,
            ));
        }

        DB::transaction(function () use ($request, $plan, $data): void {
            $plan->fill($data);
            $plan->save();

            AuditLog::create([
                'restaurant_id' => null,
                'user_id' => $request->user()?->id,
                'action' => 'subscription_plan.updated',
                'entity_type' => SubscriptionPlan::class,
                'entity_id' => $plan->id,
                'metadata' => $data,
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);
        });

        return ApiResponse::success(new SubscriptionPlanResource($plan->fresh()->loadCount('restaurants')));
    }

    public function destroy(Request $request, SubscriptionPlan $plan): JsonResponse
    {
        $this->authorize('managePlatform', Restaurant::class);

        if ($plan->restaurants()->exists() || $plan->payments()->exists()) {
            return ApiResponse::error('plan_in_use', 'This plan is assigned to restaurants or payments and cannot be deleted.', 409);
        }

        DB::transaction(function () use ($request, $plan): void {
            $id = $plan->id;
            $name = $plan->name;
            $plan->delete();

            AuditLog::create([
                'restaurant_id' => null,
                'user_id' => $request->user()?->id,
                'action' => 'subscription_plan.deleted',
                'entity_type' => SubscriptionPlan::class,
                'entity_id' => $id,
                'metadata' => ['name' => $name],
                'ip_address' => $request->ip(),
                'created_at' => now(),
            ]);
        });

        return ApiResponse::success(['deleted' => true]);
    }

    private function uniqueSlug(string $source): string
    {
        $base = Str::slug($source);
        if ($base === '') {
            $base = 'plan';
        }

        $slug = $base;
        $counter = 2;
        while (SubscriptionPlan::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
