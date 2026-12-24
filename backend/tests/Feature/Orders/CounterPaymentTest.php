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
use App\Models\TableBill;
use App\Models\User;
use App\Support\DecimalAmount;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class CounterPaymentTest extends TestCase
{
    use RefreshDatabase;

    public function test_multiple_cashiers_can_partially_pay_and_settle_a_bill_with_idempotent_retries(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $firstCashier = $this->createMember($restaurant, MemberRole::Cashier);
        $secondCashier = $this->createMember($restaurant, MemberRole::Cashier);
        $firstOrder = $this->createDineInOrder($restaurant, $table, '10.00');
        $secondOrder = $this->createDineInOrder($restaurant, $table, '20.00');
        $billId = $this->createBill(
            $restaurant,
            $table,
            $owner,
            [$firstOrder->id, $secondOrder->id],
        );

        $firstHeaders = [
            ...$this->authHeaders($firstCashier),
            'Idempotency-Key' => 'cashier-one-payment-001',
        ];
        $firstPayment = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '6.00',
                'allocations' => [
                    ['order_id' => $firstOrder->id, 'amount' => '6.00'],
                ],
            ],
            $firstHeaders,
        )
            ->assertCreated()
            ->assertJsonPath('data.amount', '6.00')
            ->assertJsonPath('data.method', 'cash')
            ->assertJsonPath('data.recorded_by.id', $firstCashier->id)
            ->assertJsonPath('data.allocations.0.order_id', $firstOrder->id)
            ->assertJsonPath('data.allocations.0.table_bill_id', $billId)
            ->assertJsonPath('data.bill.paid_amount', '6.00')
            ->assertJsonPath('data.bill.due_amount', '24.00');

        $firstPaymentId = $firstPayment->json('data.id');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '6.00',
                'allocations' => [
                    ['order_id' => $firstOrder->id, 'amount' => '6.00'],
                ],
            ],
            $firstHeaders,
        )->assertCreated()->assertJsonPath('data.id', $firstPaymentId);

        $secondPayment = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'card',
                'amount' => '24.00',
                'allocations' => [
                    ['order_id' => $firstOrder->id, 'amount' => '4.00'],
                    ['order_id' => $secondOrder->id, 'amount' => '20.00'],
                ],
            ],
            [
                ...$this->authHeaders($secondCashier),
                'Idempotency-Key' => 'cashier-two-payment-001',
            ],
        )
            ->assertCreated()
            ->assertJsonPath('data.amount', '24.00')
            ->assertJsonPath('data.recorded_by.id', $secondCashier->id)
            ->assertJsonPath('data.bill.status', 'settled')
            ->assertJsonPath('data.bill.paid_amount', '30.00')
            ->assertJsonPath('data.bill.due_amount', '0.00');

        $this->assertSame(2, \DB::table('counter_payments')->count());
        $this->assertSame(3, \DB::table('payment_allocations')->count());
        $this->assertSame(3, \DB::table('financial_ledger_entries')->count());
        foreach (DB::table('counter_payments')->get(['id', 'amount']) as $payment) {
            $allocated = DecimalAmount::sum(
                DB::table('payment_allocations')
                    ->where('counter_payment_id', $payment->id)
                    ->pluck('amount')
                    ->map(static fn ($amount): string => (string) $amount),
            );
            $this->assertSame(
                DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits((string) $payment->amount)),
                $allocated,
            );
        }
        $this->assertFalse(
            DB::table('payment_allocations')
                ->select('counter_payment_id', 'table_bill_order_id')
                ->groupBy('counter_payment_id', 'table_bill_order_id')
                ->havingRaw('COUNT(*) > 1')
                ->exists(),
        );
        $this->assertSame(3, DB::table('financial_ledger_entries')->where('purpose', 'counter_collection')->count());
        $this->assertSame(3, DB::table('financial_ledger_entries')->where('direction', 'credit')->count());
        $this->assertSame(
            3,
            DB::table('financial_ledger_entries')->distinct('source_reference')->count('source_reference'),
        );
        $this->assertSame(OrderPaymentStatus::Paid, $firstOrder->fresh()->payment_status);
        $this->assertSame(OrderPaymentStatus::Paid, $secondOrder->fresh()->payment_status);
        $this->assertSame(OrderStatus::Served, $firstOrder->fresh()->status);
        $this->assertSame(OrderStatus::Served, $secondOrder->fresh()->status);
        $this->assertSame('settled', TableBill::query()->findOrFail($billId)->status);
    }

    public function test_counter_payment_rejects_overpayment_and_allocation_amount_mismatch(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $secondOrder = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id, $secondOrder->id]);
        $headers = [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'cashier-overpay-001',
        ];
        $path = "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments";

        $this->postJson($path, [
            'method' => 'cash',
            'amount' => '10.01',
            'allocations' => [['order_id' => $order->id, 'amount' => '10.01']],
        ], $headers)->assertUnprocessable();

        $this->postJson($path, [
            'method' => 'cash',
            'amount' => '9.00',
            'allocations' => [['order_id' => $order->id, 'amount' => '8.00']],
        ], [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'cashier-mismatch-001',
        ])->assertUnprocessable();

        $this->postJson($path, [
            'method' => 'cash',
            'amount' => '10.00',
            'allocations' => [
                ['order_id' => $order->id, 'amount' => '10.00'],
                ['order_id' => $secondOrder->id, 'amount' => '0.00'],
            ],
        ], [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'cashier-zero-allocation-001',
        ])->assertUnprocessable();

        $this->assertSame(0, \DB::table('counter_payments')->count());
        $this->assertSame('20.00', $this->getBill($restaurant, $owner, $billId)->json('data.due_amount'));
    }

    public function test_only_cashiers_managers_and_owners_can_record_counter_payments(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);

        foreach ([MemberRole::Waiter, MemberRole::Kitchen] as $role) {
            $staff = $this->createMember($restaurant, $role);
            $this->postJson(
                "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
                [
                    'method' => 'cash',
                    'amount' => '10.00',
                    'allocations' => [['order_id' => $order->id, 'amount' => '10.00']],
                ],
                [
                    ...$this->authHeaders($staff),
                    'Idempotency-Key' => "denied-{$role->value}",
                ],
            )->assertForbidden();
        }
    }

    public function test_reusing_an_idempotency_key_with_a_different_payment_payload_conflicts(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createDineInOrder($restaurant, $table, '20.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);
        $headers = [
            ...$this->authHeaders($cashier),
            'Idempotency-Key' => 'cashier-reused-key-001',
        ];
        $path = "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments";

        $this->postJson($path, [
            'method' => 'cash',
            'amount' => '5.00',
            'allocations' => [['order_id' => $order->id, 'amount' => '5.00']],
        ], $headers)->assertCreated();

        $this->postJson($path, [
            'method' => 'nagad',
            'amount' => '5.00',
            'allocations' => [['order_id' => $order->id, 'amount' => '5.00']],
        ], $headers)->assertConflict();

        $this->assertSame(1, DB::table('counter_payments')->count());
        $this->assertSame(1, DB::table('payment_allocations')->count());
        $this->assertSame(1, DB::table('financial_ledger_entries')->count());
    }

    public function test_payment_allocation_cannot_reference_an_order_outside_its_bill(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $billedOrder = $this->createDineInOrder($restaurant, $table, '10.00');
        $otherOrder = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$billedOrder->id]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '10.00',
                'allocations' => [['order_id' => $otherOrder->id, 'amount' => '10.00']],
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'wrong-order-allocation-001',
            ],
        )->assertUnprocessable();

        $this->assertSame(0, DB::table('counter_payments')->count());
        $this->assertSame(OrderPaymentStatus::Unpaid, $otherOrder->fresh()->payment_status);
    }

    public function test_payment_writes_and_reads_cannot_cross_restaurant_bill_boundaries(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $otherRestaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $otherTable = RestaurantTable::factory()->for($otherRestaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $otherOwner = $this->createMember($otherRestaurant, MemberRole::Owner);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $otherOrder = $this->createDineInOrder($otherRestaurant, $otherTable, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);
        $otherBillId = $this->createBill($otherRestaurant, $otherTable, $otherOwner, [$otherOrder->id]);

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$otherBillId}/payments",
            [
                'method' => 'cash',
                'amount' => '10.00',
                'allocations' => [['order_id' => $otherOrder->id, 'amount' => '10.00']],
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'cross-tenant-payment-001',
            ],
        )->assertNotFound();

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$otherBillId}/payments",
            $this->authHeaders($cashier),
        )->assertNotFound();

        $this->assertSame(0, DB::table('counter_payments')->count());
        $this->assertSame(0, DB::table('financial_ledger_entries')->count());
    }

    public function test_confirmed_payment_cannot_be_updated_or_deleted_in_storage(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);
        $paymentId = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '10.00',
                'allocations' => [['order_id' => $order->id, 'amount' => '10.00']],
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'immutable-payment-001',
            ],
        )->assertCreated()->json('data.id');
        $allocationId = DB::table('payment_allocations')
            ->where('counter_payment_id', $paymentId)
            ->value('id');
        $ledgerId = DB::table('financial_ledger_entries')
            ->where('payment_allocation_id', $allocationId)
            ->value('id');

        $this->assertDatabaseMutationRejected(
            fn () => DB::table('counter_payments')->where('id', $paymentId)->update(['amount' => '1.00']),
            fn () => $this->assertSame(
                '10.00',
                DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits(
                    (string) DB::table('counter_payments')->where('id', $paymentId)->value('amount'),
                )),
            ),
            'Confirmed payments must reject direct updates.',
        );

        $this->assertDatabaseMutationRejected(
            fn () => DB::table('counter_payments')->where('id', $paymentId)->delete(),
            fn () => $this->assertSame(1, DB::table('counter_payments')->where('id', $paymentId)->count()),
            'Confirmed payments must reject direct deletion.',
        );

        foreach ([
            ['table' => 'payment_allocations', 'id' => $allocationId],
            ['table' => 'financial_ledger_entries', 'id' => $ledgerId],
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
    }

    public function test_ledger_source_references_are_unique_and_purpose_must_match_the_source(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '10.00',
                'allocations' => [['order_id' => $order->id, 'amount' => '10.00']],
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'ledger-reference-001',
            ],
        )->assertCreated();
        $entry = (array) DB::table('financial_ledger_entries')->first();

        $this->assertDatabaseMutationRejected(
            fn () => DB::table('financial_ledger_entries')->insert([
                ...$entry,
                'id' => (string) Str::uuid(),
            ]),
            fn () => $this->assertSame(1, DB::table('financial_ledger_entries')->count()),
            'A ledger source reference may be recorded only once.',
        );

        $this->assertDatabaseMutationRejected(
            fn () => DB::table('financial_ledger_entries')->insert([
                ...$entry,
                'id' => (string) Str::uuid(),
                'source_type' => 'payment_refund',
                'source_id' => (string) Str::uuid(),
                'source_reference' => 'invalid-purpose-source',
                'purpose' => 'counter_refund',
                'direction' => 'debit',
            ]),
            fn () => $this->assertSame(1, DB::table('financial_ledger_entries')->count()),
            'Ledger purpose and direction must match the source event.',
        );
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

    public function test_manager_reversal_uses_an_immutable_adjustment_and_reopens_only_the_bill_balance(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $order = $this->createDineInOrder($restaurant, $table, '10.00');
        $billId = $this->createBill($restaurant, $table, $owner, [$order->id]);
        $payment = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '10.00',
                'allocations' => [['order_id' => $order->id, 'amount' => '10.00']],
            ],
            [
                ...$this->authHeaders($cashier),
                'Idempotency-Key' => 'reversal-payment-001',
            ],
        )->assertCreated();
        $paymentId = $payment->json('data.id');
        $allocationId = $payment->json('data.allocations.0.id');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments/{$paymentId}/adjustments",
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '3.00',
                'reason' => 'Cash entry correction',
            ],
            [
                ...$this->authHeaders($manager),
                'Idempotency-Key' => 'reversal-adjustment-001',
            ],
        )
            ->assertCreated()
            ->assertJsonPath('data.counter_payment_id', $paymentId)
            ->assertJsonPath('data.payment_allocation_id', $allocationId)
            ->assertJsonPath('data.amount', '3.00');

        $this->getBill($restaurant, $owner, $billId)
            ->assertJsonPath('data.status', 'open')
            ->assertJsonPath('data.paid_amount', '7.00')
            ->assertJsonPath('data.due_amount', '3.00');
        $this->assertSame(OrderPaymentStatus::PartiallyPaid, $order->fresh()->payment_status);
        $this->assertSame(1, DB::table('payment_adjustments')->count());
        $this->assertSame(2, DB::table('financial_ledger_entries')->count());
        $this->assertDatabaseHas('financial_ledger_entries', [
            'purpose' => 'payment_reversal',
            'direction' => 'debit',
            'amount' => '3.00',
        ]);
        $adjustmentId = DB::table('payment_adjustments')->value('id');
        $this->assertDatabaseMutationRejected(
            fn () => DB::table('payment_adjustments')->where('id', $adjustmentId)->update(['amount' => '1.00']),
            fn () => $this->assertSame(
                '3.00',
                DecimalAmount::formatMinorUnits(DecimalAmount::minorUnits(
                    (string) DB::table('payment_adjustments')->where('id', $adjustmentId)->value('amount'),
                )),
            ),
            'Recorded adjustments must reject direct updates.',
        );
        $this->assertDatabaseMutationRejected(
            fn () => DB::table('payment_adjustments')->where('id', $adjustmentId)->delete(),
            fn () => $this->assertSame(1, DB::table('payment_adjustments')->where('id', $adjustmentId)->count()),
            'Recorded adjustments must reject direct deletion.',
        );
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

    /**
     * @param  list<string>  $orderIds
     */
    private function createBill(
        Restaurant $restaurant,
        RestaurantTable $table,
        User $owner,
        array $orderIds,
    ): string {
        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills",
            ['table_id' => $table->id, 'order_ids' => $orderIds],
            $this->authHeaders($owner),
        )->assertCreated()->json('data.id');
    }

    private function getBill(Restaurant $restaurant, User $user, string $billId): TestResponse
    {
        return $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}",
            $this->authHeaders($user),
        )->assertOk();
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
