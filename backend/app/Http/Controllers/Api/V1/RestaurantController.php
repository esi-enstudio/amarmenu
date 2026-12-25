<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MemberRole;
use App\Enums\MemberStatus;
use App\Enums\RestaurantStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateRestaurantRequest;
use App\Http\Resources\PublicRestaurantResource;
use App\Http\Resources\RestaurantResource;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\SubscriptionPlan;
use App\Support\ApiResponse;
use App\Support\Cache\CacheVersion;
use App\Support\ImageCompressor;
use App\Support\Pagination\CursorPagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class RestaurantController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Restaurant::class);

        $cursor = CursorPagination::resolveCursor($request, ['created_at', 'id']);
        $perPage = CursorPagination::resolvePerPage($request);
        $status = trim((string) $request->query('status', ''));
        $query = Restaurant::query()->with('subscriptionPlan');

        if (in_array($status, array_column(RestaurantStatus::cases(), 'value'), true)) {
            $query->where('status', $status);
        }

        $paginator = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);

        return ApiResponse::success(
            RestaurantResource::collection($paginator->items())->resolve($request),
            CursorPagination::meta($paginator),
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'alpha_dash', 'unique:restaurants,slug'],
            'description' => ['nullable', 'string'],
        ]);

        $user = $request->user();
        $restaurant = DB::transaction(function () use ($data, $user) {
            $slug = Restaurant::generateUniqueSlug($data['name'], $data['slug'] ?? null);

            $settings = PlatformSetting::current();
            $autoApprove = (bool) config('amarmenu.restaurant_auto_approve', false) || ! $settings->require_manual_approval;
            $restaurant = Restaurant::create([
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'status' => $autoApprove ? RestaurantStatus::Active : RestaurantStatus::Pending,
                'timezone' => $settings->default_timezone ?: 'Asia/Dhaka',
                'currency' => $settings->default_currency ?: 'BDT',
                'subscription_plan_id' => SubscriptionPlan::resolveDefaultPlanId($settings->default_subscription_plan_id),
                'approved_at' => $autoApprove ? now() : null,
            ]);

            RestaurantMember::create([
                'restaurant_id' => $restaurant->id,
                'user_id' => $user->id,
                'role' => MemberRole::Owner,
                'status' => MemberStatus::Active,
            ]);

            return $restaurant;
        });

        return ApiResponse::success(new RestaurantResource($restaurant), null, 201);
    }

    public function show(string $slug): JsonResponse
    {
        $restaurantId = CacheVersion::remember(
            'restaurant-slugs',
            $slug,
            static fn (): ?string => Restaurant::query()->where('slug', $slug)->value('id'),
        );

        if (! is_string($restaurantId) || $restaurantId === '') {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        $payload = CacheVersion::remember(
            "restaurant:{$restaurantId}:content",
            'profile_v3',
            static function () use ($restaurantId): ?array {
                $restaurant = Restaurant::query()->active()->find($restaurantId);

                return $restaurant ? (new PublicRestaurantResource($restaurant))->resolve() : null;
            },
        );

        if (! is_array($payload)) {
            return ApiResponse::error('not_found', 'Resource not found.', 404);
        }

        return ApiResponse::success($payload);
    }

    public function update(UpdateRestaurantRequest $request, Restaurant $restaurant): JsonResponse
    {
        $this->authorize('update', $restaurant);
        $data = $request->validated();
        $logo = $request->file('logo');
        $logo = $logo instanceof UploadedFile ? $logo : null;
        $cover = $request->file('cover');
        $cover = $cover instanceof UploadedFile ? $cover : null;
        $removeLogo = $request->boolean('remove_logo');
        $removeCover = $request->boolean('remove_cover');
        unset($data['logo'], $data['cover'], $data['remove_logo'], $data['remove_cover']);

        $oldLogo = $restaurant->logo_path;
        $oldCover = $restaurant->cover_path;
        $newPaths = [];

        try {
            if ($logo instanceof UploadedFile) {
                $newPaths['logo'] = ImageCompressor::store($logo, "restaurants/{$restaurant->id}/branding");
            }
            if ($cover instanceof UploadedFile) {
                $newPaths['cover'] = ImageCompressor::store($cover, "restaurants/{$restaurant->id}/branding");
            }

            $restaurant->fill($data);
            if (isset($newPaths['logo'])) {
                $restaurant->logo_path = $newPaths['logo'];
            } elseif ($removeLogo) {
                $restaurant->logo_path = null;
            }
            if (isset($newPaths['cover'])) {
                $restaurant->cover_path = $newPaths['cover'];
            } elseif ($removeCover) {
                $restaurant->cover_path = null;
            }
            $restaurant->save();
        } catch (Throwable $exception) {
            if ($newPaths !== []) {
                Storage::disk('public')->delete(array_values($newPaths));
            }

            throw $exception;
        }

        if ((isset($newPaths['logo']) || $removeLogo) && is_string($oldLogo) && $oldLogo !== ($newPaths['logo'] ?? null)) {
            Storage::disk('public')->delete($oldLogo);
        }
        if ((isset($newPaths['cover']) || $removeCover) && is_string($oldCover) && $oldCover !== ($newPaths['cover'] ?? null)) {
            Storage::disk('public')->delete($oldCover);
        }

        return ApiResponse::success(new RestaurantResource($restaurant));
    }
}
