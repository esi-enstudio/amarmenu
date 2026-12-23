<?php

namespace Database\Seeders;

use App\Models\SubscriptionPlan;
use Illuminate\Database\Seeder;

class SubscriptionPlanSeeder extends Seeder
{
    public function run(): void
    {
        SubscriptionPlan::query()->updateOrCreate(
            ['slug' => 'free'],
            [
                'name' => 'Free',
                'description' => 'Everything a small restaurant needs to get started with QR menus and ordering.',
                'price' => 0,
                'currency' => 'BDT',
                'billing_period' => 'monthly',
                'max_products' => 10,
                'max_tables' => 1,
                'max_staff' => 1,
                'max_images_per_product' => 1,
                'features' => ['Up to 10 menu products', '1 dine-in table', 'Basic order dashboard'],
                'feature_flags' => [
                    'variable_products' => true,
                    'product_gallery' => true,
                ],
                'is_active' => true,
                'sort_order' => 1,
            ]
        );

        SubscriptionPlan::query()->updateOrCreate(
            ['slug' => 'premium'],
            [
                'name' => 'Premium',
                'description' => 'Unlimited menu, tables, staff access and reports for growing restaurants.',
                'price' => 1500,
                'currency' => 'BDT',
                'billing_period' => 'monthly',
                'max_products' => null,
                'max_tables' => null,
                'max_staff' => null,
                'max_images_per_product' => 5,
                'features' => [
                    'Unlimited menu products',
                    'Unlimited tables & QR codes',
                    'Reports, staff and priority support',
                ],
                'feature_flags' => [
                    'variable_products' => true,
                    'product_gallery' => true,
                ],
                'is_active' => true,
                'sort_order' => 2,
            ]
        );
    }
}
