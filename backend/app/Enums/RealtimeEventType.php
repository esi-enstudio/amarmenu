<?php

namespace App\Enums;

enum RealtimeEventType: string
{
    case OrderPlaced = 'order.placed';
    case OrderConfirmed = 'order.confirmed';
    case OrderRejected = 'order.rejected';
    case OrderCancelled = 'order.cancelled';
    case KitchenTaskUpdated = 'kitchen.task.updated';
    case OrderItemUnavailable = 'order.item.unavailable';
    case OrderItemServed = 'order.item.served';
    case OrderCompleted = 'order.completed';
    case TableStatusUpdated = 'table.status.updated';
    case TableBillCreated = 'table_bill.created';
    case TableBillOrdersAdded = 'table_bill.orders_added';
    case BillPaymentRecorded = 'bill.payment.recorded';
    case BillPaymentAdjusted = 'bill.payment.adjusted';
    case BillRefundUpdated = 'bill.refund.updated';
    case StaffAccessRevoked = 'staff.access_revoked';

    /**
     * @return list<string>
     */
    public function allowedPayloadKeys(): array
    {
        return match ($this) {
            self::OrderPlaced,
            self::OrderConfirmed,
            self::OrderRejected,
            self::OrderCancelled,
            self::KitchenTaskUpdated,
            self::OrderItemUnavailable,
            self::OrderItemServed,
            self::OrderCompleted,
            self::TableStatusUpdated,
            self::TableBillCreated,
            self::TableBillOrdersAdded,
            self::BillPaymentRecorded,
            self::BillPaymentAdjusted,
            self::BillRefundUpdated,
            self::StaffAccessRevoked => [],
        };
    }
}
