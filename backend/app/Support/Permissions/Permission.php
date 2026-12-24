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

    public const ORDERS_VIEW = 'orders.view';

    public const ORDERS_VIEW_KITCHEN = 'orders.view_kitchen';

    public const ORDERS_CONFIRM = 'orders.confirm';

    public const ORDERS_KITCHEN_PROCESS = 'orders.kitchen_process';

    public const ORDERS_SERVE = 'orders.serve';

    public const ORDERS_REJECT = 'orders.reject';

    public const REPORTS_VIEW = 'reports.view';

    public const TABLES_MANAGE = 'tables.manage';

    public const TABLES_VIEW = 'tables.view';

    public const TABLES_UPDATE_STATUS = 'tables.update_status';

    public const BILLS_VIEW = 'bills.view';

    public const BILLS_MANAGE = 'bills.manage';

    public const BILLS_PAYMENTS_RECORD = 'bills.payments.record';

    public const BILLS_REFUNDS_REQUEST = 'bills.refunds.request';

    public const BILLS_REFUNDS_RECORD = 'bills.refunds.record';

    public const BILLS_REFUNDS_APPROVE = 'bills.refunds.approve';

    public const BILLS_ADJUSTMENTS_RECORD = 'bills.adjustments.record';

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
                self::ORDERS_VIEW,
                self::ORDERS_VIEW_KITCHEN,
                self::ORDERS_CONFIRM,
                self::ORDERS_KITCHEN_PROCESS,
                self::ORDERS_SERVE,
                self::ORDERS_REJECT,
                self::REPORTS_VIEW,
                self::TABLES_MANAGE,
                self::TABLES_VIEW,
                self::TABLES_UPDATE_STATUS,
                self::BILLS_VIEW,
                self::BILLS_MANAGE,
                self::BILLS_PAYMENTS_RECORD,
                self::BILLS_REFUNDS_REQUEST,
                self::BILLS_REFUNDS_RECORD,
                self::BILLS_REFUNDS_APPROVE,
                self::BILLS_ADJUSTMENTS_RECORD,
            ],
            MemberRole::Manager => [
                self::RESTAURANT_MEMBERS_VIEW,
                self::RESTAURANT_MEMBERS_MANAGE,
                self::MENU_MANAGE,
                self::ORDERS_MANAGE,
                self::ORDERS_VIEW,
                self::ORDERS_CONFIRM,
                self::ORDERS_KITCHEN_PROCESS,
                self::ORDERS_SERVE,
                self::ORDERS_REJECT,
                self::REPORTS_VIEW,
                self::TABLES_MANAGE,
                self::TABLES_VIEW,
                self::TABLES_UPDATE_STATUS,
                self::BILLS_VIEW,
                self::BILLS_MANAGE,
                self::BILLS_PAYMENTS_RECORD,
                self::BILLS_REFUNDS_REQUEST,
                self::BILLS_REFUNDS_RECORD,
                self::BILLS_REFUNDS_APPROVE,
                self::BILLS_ADJUSTMENTS_RECORD,
            ],
            MemberRole::Cashier => [
                self::ORDERS_VIEW,
                self::TABLES_VIEW,
                self::BILLS_VIEW,
                self::BILLS_MANAGE,
                self::BILLS_PAYMENTS_RECORD,
                self::BILLS_REFUNDS_REQUEST,
                self::BILLS_REFUNDS_RECORD,
            ],
            MemberRole::Waiter => [
                self::ORDERS_VIEW,
                self::ORDERS_CONFIRM,
                self::ORDERS_SERVE,
                self::ORDERS_REJECT,
                self::TABLES_VIEW,
                self::TABLES_UPDATE_STATUS,
            ],
            MemberRole::Kitchen => [
                self::ORDERS_VIEW,
                self::ORDERS_VIEW_KITCHEN,
                self::ORDERS_KITCHEN_PROCESS,
            ],
        };
    }
}
