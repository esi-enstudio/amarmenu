<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\MemberRole;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\OrderReceipt;
use App\Models\Restaurant;
use App\Models\RestaurantMember;
use App\Models\RestaurantTable;
use App\Models\SaleRecognition;
use App\Models\User;
use App\Support\DecimalAmount;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class FinancialReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_financial_summary_reconciles_sales_collections_due_refunds_and_net_sales(): void
    {
        $this->travelTo(now()->startOfDay()->setTime(12, 0));
        $restaurant = Restaurant::factory()->active()->create(['timezone' => 'UTC']);
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $order = $this->createDineInOrder($restaurant, $table, '20.00');
        $billId = $this->createBill($restaurant, $table, $owner, $order);

        $payment = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '20.00',
                'allocations' => [['order_id' => $order->id, 'amount' => '20.00']],
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'report-payment-001'],
        )->assertCreated();
        $paymentId = $payment->json('data.id');
        $allocationId = $payment->json('data.allocations.0.id');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments/{$paymentId}/adjustments",
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '5.00',
                'reason' => 'Correction for report test',
            ],
            [...$this->authHeaders($manager), 'Idempotency-Key' => 'report-adjustment-001'],
        )->assertCreated();

        $refundRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '3.00',
                'reason' => 'Refund for report test',
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'report-refund-001'],
        )->assertCreated();
        $requestId = $refundRequest->json('data.id');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$requestId}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$requestId}/record",
            [],
            $this->authHeaders($cashier),
        )->assertOk();

        $order->forceFill(['status' => OrderStatus::Completed])->save();
        $this->createSaleRecognition($restaurant, $order, [
            'subtotal' => '22.00',
            'discount_amount' => '2.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'gross_amount' => '20.00',
        ]);

        $response = $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/reports/financial-summary?range_days=7",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.currency', $restaurant->currency)
            ->assertJsonPath('data.range_days', 7)
            ->assertJsonPath('data.gross_sales', '20.00')
            ->assertJsonPath('data.collections', '15.00')
            ->assertJsonPath('data.outstanding_due', '5.00')
            ->assertJsonPath('data.total_refunds', '3.00')
            ->assertJsonPath('data.net_sales', '17.00')
            ->assertJsonPath('data.discount_amount', '2.00')
            ->assertJsonPath('data.tax_amount', '0.00')
            ->assertJsonPath('data.service_charge_amount', '0.00');

        $report = $response->json('data');
        $recognition = DB::table('sale_recognitions')->where('order_id', $order->id)->first();
        $billOrder = DB::table('table_bill_orders')->where('order_id', $order->id)->first();
        $ledgerEntries = DB::table('financial_ledger_entries')
            ->where('restaurant_id', $restaurant->id)
            ->get();
        $recognizedGross = DecimalAmount::sum([(string) $recognition->gross_amount]);
        $collections = DecimalAmount::sum(
            $ledgerEntries->where('purpose', 'counter_collection')
                ->where('direction', 'credit')
                ->pluck('amount')
                ->map(static fn ($amount): string => (string) $amount),
        );
        $reversals = DecimalAmount::sum(
            $ledgerEntries->where('purpose', 'payment_reversal')
                ->where('direction', 'debit')
                ->pluck('amount')
                ->map(static fn ($amount): string => (string) $amount),
        );
        $refunds = DecimalAmount::sum(
            $ledgerEntries->where('purpose', 'counter_refund')
                ->where('direction', 'debit')
                ->pluck('amount')
                ->map(static fn ($amount): string => (string) $amount),
        );
        $billTotal = DecimalAmount::sum([(string) $billOrder->total]);
        $due = DecimalAmount::formatMinorUnits(
            max(
                0,
                DecimalAmount::minorUnits($billTotal)
                    - DecimalAmount::minorUnits($collections)
                    + DecimalAmount::minorUnits($reversals),
            ),
        );
        $netSales = DecimalAmount::formatMinorUnits(
            DecimalAmount::minorUnits($recognizedGross) - DecimalAmount::minorUnits($refunds),
        );

        $this->assertSame(1, $ledgerEntries->where('purpose', 'counter_collection')->count());
        $this->assertSame(1, $ledgerEntries->where('purpose', 'payment_reversal')->count());
        $this->assertSame(1, $ledgerEntries->where('purpose', 'counter_refund')->count());
        $this->assertSame('20.00', $recognizedGross);
        $this->assertSame($recognizedGross, $report['gross_sales']);
        foreach ([
            'discount_amount',
            'tax_amount',
            'service_charge_amount',
        ] as $component) {
            $this->assertSame(
                DecimalAmount::sum([(string) $recognition->{$component}]),
                $report[$component],
            );
        }
        $this->assertSame(
            DecimalAmount::formatMinorUnits(
                DecimalAmount::minorUnits($collections) - DecimalAmount::minorUnits($reversals),
            ),
            $report['collections'],
        );
        $this->assertSame($due, $report['outstanding_due']);
        $this->assertSame($refunds, $report['total_refunds']);
        $this->assertSame('17.00', $netSales);
        $this->assertSame($netSales, $report['net_sales']);
    }

    public function test_financial_summary_filters_sales_by_completion_date_and_checks_report_permission(): void
    {
        $reportTime = now()->startOfDay()->setTime(12, 0);
        $this->travelTo($reportTime->copy()->subDays(10));
        $restaurant = Restaurant::factory()->active()->create(['timezone' => 'UTC']);
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $oldOrder = $this->createDineInOrder($restaurant, $table, '50.00');
        $billId = $this->createBill($restaurant, $table, $owner, $oldOrder);
        $payment = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => '50.00',
                'allocations' => [['order_id' => $oldOrder->id, 'amount' => '50.00']],
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'report-old-payment-001'],
        )->assertCreated();
        $allocationId = $payment->json('data.allocations.0.id');
        $oldOrder->forceFill(['status' => OrderStatus::Completed])->save();
        $this->createSaleRecognition($restaurant, $oldOrder, ['gross_amount' => '50.00']);

        $this->travelTo($reportTime);
        $refundRequest = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '10.00',
                'reason' => 'Refund in the selected period',
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => 'report-current-refund-001'],
        )->assertCreated();
        $requestId = $refundRequest->json('data.id');
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$requestId}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();
        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$requestId}/record",
            [],
            $this->authHeaders($cashier),
        )->assertOk();
        $this->assertSame(OrderStatus::Completed, $oldOrder->fresh()->status);
        $this->assertSame(OrderPaymentStatus::PartiallyRefunded, $oldOrder->fresh()->payment_status);
        $currentOrder = Order::factory()->for($restaurant)->create([
            'status' => OrderStatus::Completed,
            'fulfillment_type' => FulfillmentType::Takeaway,
            'payment_status' => OrderPaymentStatus::Paid,
            'total' => '4.25',
            'currency' => $restaurant->currency,
        ]);
        $this->createSaleRecognition($restaurant, $currentOrder, ['gross_amount' => '4.25']);
        foreach (['0.10', '0.20'] as $amount) {
            $centOrder = Order::factory()->for($restaurant)->create([
                'status' => OrderStatus::Completed,
                'fulfillment_type' => FulfillmentType::Takeaway,
                'payment_status' => OrderPaymentStatus::Paid,
                'total' => $amount,
                'currency' => $restaurant->currency,
            ]);
            $this->createSaleRecognition($restaurant, $centOrder, ['gross_amount' => $amount]);
        }

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/reports/financial-summary?range_days=7",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.gross_sales', '4.55')
            ->assertJsonPath('data.completed_orders', 3)
            ->assertJsonPath('data.collections', '0.00')
            ->assertJsonPath('data.total_refunds', '10.00')
            ->assertJsonPath('data.net_sales', '-5.45');
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/reports/financial-summary?range_days=7",
            $this->authHeaders($manager),
        )->assertOk();

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/reports/financial-summary?range_days=7",
            $this->authHeaders($cashier),
        )->assertForbidden();

        $otherRestaurant = Restaurant::factory()->active()->create();
        $this->getJson(
            "/api/v1/restaurants/{$otherRestaurant->id}/reports/financial-summary?range_days=7",
            $this->authHeaders($owner),
        )->assertForbidden();
    }

    public function test_financial_summary_rejects_unsupported_ranges(): void
    {
        $restaurant = Restaurant::factory()->active()->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);

        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/reports/financial-summary?range_days=14",
            $this->authHeaders($owner),
        )->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'range_days');
    }

    public function test_financial_report_includes_events_at_dhaka_start_boundary_and_excludes_events_before_it(): void
    {
        $timezone = 'Asia/Dhaka';
        $reportNow = CarbonImmutable::create(2026, 12, 25, 0, 30, 0, $timezone);
        $periodStart = $reportNow->startOfDay()->subDays(6);
        $this->travelTo($reportNow->utc());

        $restaurant = Restaurant::factory()->active()->create(['timezone' => $timezone]);
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $owner = $this->createMember($restaurant, MemberRole::Owner);
        $cashier = $this->createMember($restaurant, MemberRole::Cashier);
        $manager = $this->createMember($restaurant, MemberRole::Manager);
        $order = $this->createDineInOrder($restaurant, $table, '20.00');
        $billId = $this->createBill($restaurant, $table, $owner, $order);

        $this->travelTo($periodStart->subSecond()->utc());
        $beforeBoundaryAllocation = $this->recordPayment(
            $restaurant,
            $billId,
            $order,
            $cashier,
            '3.00',
            'dhaka-before-boundary',
        );
        $this->recordRefund(
            $restaurant,
            $billId,
            $cashier,
            $manager,
            $beforeBoundaryAllocation,
            'dhaka-before-boundary-refund',
        );

        $this->travelTo($periodStart->utc());
        $atBoundaryAllocation = $this->recordPayment(
            $restaurant,
            $billId,
            $order,
            $cashier,
            '4.00',
            'dhaka-at-boundary',
        );
        $this->recordRefund(
            $restaurant,
            $billId,
            $cashier,
            $manager,
            $atBoundaryAllocation,
            'dhaka-at-boundary-refund',
        );

        $beforeBoundarySale = Order::factory()->for($restaurant)->create([
            'status' => OrderStatus::Completed,
            'fulfillment_type' => FulfillmentType::Takeaway,
            'payment_status' => OrderPaymentStatus::Paid,
        ]);
        $this->createSaleRecognition(
            $restaurant,
            $beforeBoundarySale,
            ['gross_amount' => '100.00'],
            $periodStart->subSecond()->utc(),
        );
        $atBoundarySale = Order::factory()->for($restaurant)->create([
            'status' => OrderStatus::Completed,
            'fulfillment_type' => FulfillmentType::Takeaway,
            'payment_status' => OrderPaymentStatus::Paid,
        ]);
        $this->createSaleRecognition(
            $restaurant,
            $atBoundarySale,
            [
                'subtotal' => '3.00',
                'discount_amount' => '0.50',
                'gross_amount' => '2.50',
            ],
            $periodStart->utc(),
        );

        $this->travelTo($reportNow->utc());
        $this->getJson(
            "/api/v1/restaurants/{$restaurant->id}/reports/financial-summary?range_days=7",
            $this->authHeaders($owner),
        )
            ->assertOk()
            ->assertJsonPath('data.period_start', $periodStart->toDateString())
            ->assertJsonPath('data.period_end', $reportNow->toDateString())
            ->assertJsonPath('data.gross_sales', '2.50')
            ->assertJsonPath('data.collections', '4.00')
            ->assertJsonPath('data.total_refunds', '1.00')
            ->assertJsonPath('data.net_sales', '1.50');
    }

    /**
     * @param  array{subtotal?:string,discount_amount?:string,tax_amount?:string,service_charge_amount?:string,gross_amount:string}  $amounts
     */
    private function createSaleRecognition(
        Restaurant $restaurant,
        Order $order,
        array $amounts,
        ?\DateTimeInterface $recognizedAt = null,
    ): void {
        $recognizedAt ??= now();
        $receipt = OrderReceipt::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'currency' => $restaurant->currency,
            'receipt_number' => 'RCP-'.$order->order_number,
            'snapshot' => [],
            'issued_at' => $recognizedAt,
            'created_at' => $recognizedAt,
        ]);
        SaleRecognition::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_receipt_id' => $receipt->id,
            'currency' => $restaurant->currency,
            'subtotal' => $amounts['subtotal'] ?? $amounts['gross_amount'],
            'discount_amount' => $amounts['discount_amount'] ?? '0.00',
            'tax_amount' => $amounts['tax_amount'] ?? '0.00',
            'service_charge_amount' => $amounts['service_charge_amount'] ?? '0.00',
            'gross_amount' => $amounts['gross_amount'],
            'source_reference' => 'order_completed:'.$order->id,
            'recognized_at' => $recognizedAt,
        ]);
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
        Order $order,
        User $cashier,
        string $amount,
        string $idempotencyKey,
    ): string {
        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/payments",
            [
                'method' => 'cash',
                'amount' => $amount,
                'allocations' => [['order_id' => $order->id, 'amount' => $amount]],
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => $idempotencyKey],
        )->assertCreated()->json('data.allocations.0.id');
    }

    private function recordRefund(
        Restaurant $restaurant,
        string $billId,
        User $cashier,
        User $manager,
        string $allocationId,
        string $idempotencyKey,
    ): TestResponse {
        $request = $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests",
            [
                'payment_allocation_id' => $allocationId,
                'amount' => '1.00',
                'reason' => 'Timezone boundary test',
            ],
            [...$this->authHeaders($cashier), 'Idempotency-Key' => $idempotencyKey],
        )->assertCreated();
        $requestId = $request->json('data.id');

        $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$requestId}/approve",
            [],
            $this->authHeaders($manager),
        )->assertOk();

        return $this->postJson(
            "/api/v1/restaurants/{$restaurant->id}/table-bills/{$billId}/refund-requests/{$requestId}/record",
            [],
            $this->authHeaders($cashier),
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
