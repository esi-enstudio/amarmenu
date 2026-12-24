<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\MemberRole;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\User;
use App\Support\DecimalAmount;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class RefundApprovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_manager_approval_precedes_manual_refund_recording_and_completed_order_stays_completed(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $order = $this->createDineInOrder($restaurant, $table, '30.00');
        $billId = $this->createBill($restaurant, $table, $owner, $order);
        $payment = $this->recordPayment($restaurant, $billId, $cashier, $order, '30.00');
        $paymentAllocationId = $payment->json('data.allocations.0.id');
        $order->forceFill([
            'status' => OrderStatus::Completed,
            'completed_at' => now(),
        ])->save();

        $refundRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $paymentAllocationId,
                'amount' => '7.50',
                'reason' => 'Meal quality issue',
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'refund-request-create-001',
            ],
        )
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.payment_allocation_id', $paymentAllocationId);
        $refundRequestId = $refundRequest->json('data.id');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $paymentAllocationId,
                'amount' => '7.50',
                'reason' => 'Meal quality issue',
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'refund-request-create-001',
            ],
        )->assertCreated()->assertJsonPath('data.id', $refundRequestId);
        $this->assertSame(1, DB::table('refund_requests')->count());
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $paymentAllocationId,
                'amount' => '6.50',
                'reason' => 'Changed amount',
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'refund-request-create-001',
            ],
        )->assertConflict();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/approve",
            [],
            $this->authHeaders($cashier),
        )->assertForbidden();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/approve",
            [],
            $this->authHeaders($manager),
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.refund', null);

        $this->assertSame(0, DB::table('payment_refunds')->count());
        $this->assertSame(1, DB::table('financial_ledger_entries')->count());
        $this->assertSame(OrderPaymentStatus::Paid, $order->fresh()->payment_status);
        $this->assertSame(OrderStatus::Completed, $order->fresh()->status);

        $recordedRefund = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/record",
            [],
            $this->authHeaders($cashier),
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'refunded')
            ->assertJsonPath('data.refund.amount', '7.50')
            ->assertJsonPath('data.refund.counter_payment_id', $payment->json('data.id'))
            ->assertJsonPath('data.refund.payment_allocation_id', $paymentAllocationId)
            ->assertJsonPath('data.refund.order_id', $order->id)
            ->assertJsonPath('data.refund.table_bill_id', $billId)
            ->assertJsonPath('data.refund.approved_by.id', $manager->id)
            ->assertJsonPath('data.refund.recorded_by.id', $cashier->id);
        $refundId = $recordedRefund->json('data.refund.id');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/record",
            [],
            $this->authHeaders($manager),
        )
            ->assertOk()
            ->assertJsonPath('data.refund.id', $refundId);

        $this->assertSame(OrderStatus::Completed, $order->fresh()->status);
        $this->assertSame(OrderPaymentStatus::PartiallyRefunded, $order->fresh()->payment_status);
        $this->assertSame(
            1,
            DB::table('payment_refunds')
                ->where('refund_request_id', $refundRequestId)
                ->where('payment_allocation_id', $paymentAllocationId)
                ->count(),
        );
        $ledgerRefund = DB::table('financial_ledger_entries')
            ->where('purpose', 'counter_refund')
            ->first();
        $this->assertNotNull($ledgerRefund);
        $this->assertSame('debit', $ledgerRefund->direction);
        $this->assertSame(
            '7.50',
            DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits((string) $ledgerRefund->amount)),
        );
        $this->assertSame(2, DB::table('financial_ledger_entries')->count());

        foreach ([
            ['table' => 'payment_refunds', 'id' => DB::table('payment_refunds')->value('id')],
            ['table' => 'financial_ledger_entries', 'id' => $ledgerRefund->id],
        ] as $record) {
            $this->assertDatabaseMutationRejected(
                fn () => DB::table($record['table'])->where('id', $record['id'])->update(['amount' => '1.00']),
                fn () => $this->assertSame(1, DB::table($record['table'])->where('id', $record['id'])->count()),
                "Confirmed {$record['table']} rows must reject direct updates.",
            );

            $this->assertDatabaseMutationRejected(
                fn () => DB::table($record['table'])->where('id', $record['id'])->delete(),
                fn () => $this->assertSame(1, DB::table($record['table'])->where('id', $record['id'])->count()),
                "Confirmed {$record['table']} rows must reject direct deletion.",
            );
        }

        $bill = $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}",
            $this->authHeaders($owner),
        )->assertOk();
        $bill->assertJsonPath('data.status', 'settled')
            ->assertJsonPath('data.paid_amount', '30.00')
            ->assertJsonPath('data.due_amount', '0.00');

        $ownerRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $paymentAllocationId,
                'amount' => '1.00',
                'reason' => 'Owner approval permission check',
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'owner-refund-approval-001',
            ],
        )->assertCreated();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$ownerRequest->json('data.id')}/approve",
            [],
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.refund', null);
    }

    private function assertDatabaseMutationRejected(
        callable $mutation,
        callable $verifyUnchanged,
        string $failureMessage,
    ): void {
        DB::beginTransaction();

        try {
            $mutation();
        } catch (QueryException) {
            DB::rollBack();
            $verifyUnchanged();

            return;
        }

        DB::rollBack();
        $this->fail($failureMessage);
    }

    public function test_pending_refund_amounts_are_reserved_and_cannot_be_over_refunded(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, $order);
        $payment = $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');
        $requestPath = "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests";
        $headers = [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'refund-reservation-001',
        ];

        $firstRequest = $this->postJson($requestPath, [
            'payment_allocation_id' => $payment->json('data.allocations.0.id'),
            'amount' => '7.00',
            'reason' => 'First requested refund',
        ], $headers)->assertCreated();

        $this->postJson($requestPath, [
            'payment_allocation_id' => $payment->json('data.allocations.0.id'),
            'amount' => '4.00',
            'reason' => 'Exceeds unreserved collected amount',
        ], [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'refund-reservation-002',
        ])->assertUnprocessable();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$firstRequest->json('data.id')}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();

        $this->postJson($requestPath, [
            'payment_allocation_id' => $payment->json('data.allocations.0.id'),
            'amount' => '4.00',
            'reason' => 'Exceeds remaining refundable amount',
        ], [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'refund-reservation-003',
        ])->assertUnprocessable();

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$firstRequest->json('data.id')}/record",
            [],
            $this->authHeaders($cashier),
        )->assertOk()->assertJsonPath('data.status', 'refunded');

        $this->assertSame(1, DB::table('payment_refunds')->count());
        $this->assertSame(2, DB::table('financial_ledger_entries')->count());
    }

    public function test_waiter_and_kitchen_cannot_request_refunds_and_cross_tenant_bill_is_hidden(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $otherOrder = $this->createDineInOrder($otherRestaurant, $otherTable, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, $order);
        $otherBillId = $this->createBill($otherRestaurant, $otherTable, $otherOwner, $otherOrder);
        $payment = $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');

        foreach ([MemberRole::Waiter, MemberRole::Kitchen] as $role) {
            $staff = $this->createMember($restaurant, $role);
            $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
                [
                    'payment_allocation_id' => $payment->json('data.allocations.0.id'),
                    'amount' => '1.00',
                    'reason' => 'Not allowed',
                ], [
                    ...$this->authHeaders($staff),
                    'Idempotency-Key' => "denied-refund-{$role->value}",
                ],
            )->assertForbidden();
        }

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$otherBillId}/refund-requests",
            [
                'payment_allocation_id' => $payment->json('data.allocations.0.id'),
                'amount' => '1.00',
                'reason' => 'Cross-tenant attempt',
            ], [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'cross-tenant-refund-001',
            ],
        )->assertNotFound();

        $this->assertSame(0, DB::table('refund_requests')->count());
        $this->assertSame(1, DB::table('counter_payments')->count());
    }

    public function test_pending_and_approved_unpaid_refunds_block_table_release_until_manually_recorded(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, $order);
        $payment = $this->recordPayment($restaurant, $billId, $cashier, $order, '10.00');
        $order->forceFill([
            'status' => OrderStatus::Completed,
            'completed_at' => now(),
        ])->save();
        $refundRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $payment->json('data.allocations.0.id'),
                'amount' => '1.00',
                'reason' => 'Pending review',
            ], [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'pending-release-refund-001',
            ],
        )->assertCreated();
        $refundRequestId = $refundRequest->json('data.id');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}/status",
            ['status' => 'cleaning'],
            $this->authHeaders($owner),
        )
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'table_has_unsettled_orders');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$refundRequestId}/reject",
            ['reason' => 'Refund not applicable'],
            $this->authHeaders($manager),
        )->assertOk()->assertJsonPath('data.status', 'rejected');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $payment->json('data.allocations.0.id'),
                'amount' => '1.00',
                'reason' => 'Approved but not paid',
            ], [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'approved-release-refund-001',
            ],
        )->assertCreated();

        $approvedRequestId = DB::table('refund_requests')->where('reason', 'Approved but not paid')->value('id');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$approvedRequestId}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk()->assertJsonPath('data.status', 'approved');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}/status",
            ['status' => 'cleaning'],
            $this->authHeaders($owner),
        )
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.code', 'table_has_unsettled_orders');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$approvedRequestId}/record",
            [],
            $this->authHeaders($manager),
        )->assertOk()->assertJsonPath('data.status', 'refunded');

        $this->patchJson(
            "/api/v1/restaurants/{$restaurant->id}/tables/{$table->id}/status",
            ['status' => 'cleaning'],
            $this->authHeaders($owner),
        )->assertOk();
    }

    private function createDineInOrder(
        Restaurant $restaurant,
        RestaurantTable $table,
        string $total,
    ): Order {
        return Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'currency' => $restaurant->currency,
            'subtotal' => $total,
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => $total,
        ]);
    }

    private function createBill(
        Restaurant $restaurant,
        RestaurantTable $table,
        User $owner,
        Order $order,
    ): string {
        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => [$order->id]],
            $this->authHeaders($owner),
        )->assertCreated()->json('data.id');
    }

    private function recordPayment(
        Restaurant $restaurant,
        string $billId,
        User $cashier,
        Order $order,
        string $amount,
    ): TestResponse {
        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => $amount,
                'allocations' => [['order_id' => $order->id, 'amount' => $amount]],
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'refund-test-payment-'.$order->id,
            ],
        )->assertCreated();
    }

    private function createMember(Restaurant $restaurant, MemberRole $role): User
    {
        $user = User::factory()->create();
        RestaurantMember::factory()->create([
            'restaurant_id' => $restaurant->id,
            'user_id' => $user->id,
            'role' => $role,
        ]);

        return $user;
    }

    /**
     * @return array{Authorization:string}
     */
    private function authHeaders(User $user): array
    {
        Auth::forgetGuards();

        return ['Authorization' => 'Bearer '.$user->createToken('test')->plainTextToken];
    }
}
