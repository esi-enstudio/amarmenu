<?php

namespace App\Support\Permissions;

use App\Enums\MemberRole;

final class Permission
{
    public const PLATFORM_RESTAURANTS_VIEW = 'platform.restaurants.view';

    public const PLATFORM_RESTAURANTS_MANAGE = 'platform.restaurants.manage';

    public const RESTAURANT_MANAGE = 'restaurant.manage';

    public const RESTAURANT_MEMBERS_VIEW = 'restaurant.members.view';

    public const RESTAURANT_MEMBERS_MANAGE = 'restaurant.members.manage';

    public const MENU_MANAGE = 'menu.manage';

    public const ORDERS_MANAGE = 'orders.manage';

    public const ORDERS_VIEW_KITCHEN = 'orders.view_kitchen';

    public const REPORTS_VIEW = 'reports.view';

    public const TABLES_MANAGE = 'tables.manage';

    /** @return list<string> */
    public static function forRole(MemberRole $role): array
    {
        return match ($role) {
            MemberRole::Owner => [
                self::RESTAURANT_MANAGE,
                self::RESTAURANT_MEMBERS_VIEW,
                self::RESTAURANT_MEMBERS_MANAGE,
                self::MENU_MANAGE,
                self::ORDERS_MANAGE,
                self::ORDERS_VIEW_KITCHEN,
                self::REPORTS_VIEW,
                self::TABLES_MANAGE,
            ],
            MemberRole::Manager => [
                self::RESTAURANT_MEMBERS_VIEW,
                self::RESTAURANT_MEMBERS_MANAGE,
                self::MENU_MANAGE,
                self::ORDERS_MANAGE,
                self::REPORTS_VIEW,
                self::TABLES_MANAGE,
            ],
            MemberRole::Cashier => [
                self::ORDERS_MANAGE,
            ],
            MemberRole::Waiter => [
                self::ORDERS_MANAGE,
            ],
            MemberRole::Kitchen => [
                self::ORDERS_VIEW_KITCHEN,
            ],
        };
    }
}
