<?php

namespace Tests\Feature\Orders;

use App\Enums\FulfillmentType;
use App\Enums\KitchenAcceptanceStatus;
use App\Enums\KitchenTaskStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderStatus;
use App\Enums\RestaurantTableStatus;
use App\Models\AuditLog;
use App\Models\KitchenStation;
use App\Models\KitchenTask;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemException;
use App\Models\OrderReceipt;
use App\Models\OrderStatusHistory;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\SaleRecognition;
use App\Models\TableBill;
use App\Models\TableBillOrder;
use App\Models\User;
use App\Support\Orders\CounterPaymentService;
use App\Support\Orders\OrderItemExceptionService;
use App\Support\Orders\OrderWorkflowService;
use App\Support\Orders\TableBillConflictException;
use App\Support\Orders\TableBillService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class TableBillConcurrencyTest extends TestCase
{
    public function test_parallel_completion_requests_create_one_receipt_and_sale_recognition(): void
    {
        if (
            DB::connection()->getDriverName() !== 'pgsql'
            || ! filter_var(env('AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS'), FILTER_VALIDATE_BOOLEAN)
        ) {
            $this->markTestSkipped('Requires the explicitly enabled isolated PostgreSQL test database.');
        }

        $database = (string) config('database.connections.'.config('database.default').'.database');
        $this->assertMatchesRegularExpression('/(^|_)test($|_)/i', $database);

        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::Takeaway,
            'status' => OrderStatus::Served,
            'kitchen_status' => KitchenAcceptanceStatus::Accepted,
            'payment_status' => OrderPaymentStatus::Paid,
            'currency' => $restaurant->currency,
            'subtotal' => '25.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '25.00',
        ]);
        $item = OrderItem::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'product_name' => 'Concurrency test item',
            'quantity' => 1,
            'served_quantity' => 1,
            'unit_price' => '25.00',
            'line_total' => '25.00',
        ]);
        $station = KitchenStation::query()->create([
            'restaurant_id' => $restaurant->id,
            'name' => 'Completion concurrency station',
            'is_general' => false,
            'is_active' => true,
        ]);
        KitchenTask::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'order_item_id' => $item->id,
            'kitchen_station_id' => $station->id,
            'station_name' => $station->name,
            'status' => KitchenTaskStatus::Ready,
        ]);
        $environment = $this->workerEnvironment($restaurant, $table, $order, $actor);

        try {
            $this->runConcurrentWorkers($environment, ['complete_order', 'complete_order']);

            $this->assertSame(OrderStatus::Completed, $order->fresh()->status);
            $this->assertSame(
                1,
                OrderStatusHistory::query()
                    ->where('order_id', $order->id)
                    ->where('to_status', OrderStatus::Completed->value)
                    ->count(),
            );
            $this->assertSame(1, OrderReceipt::query()->where('order_id', $order->id)->count());
            $this->assertSame(1, SaleRecognition::query()->where('order_id', $order->id)->count());
        } finally {
            $this->cleanupCompletionFixture($restaurant, $table, $order, $actor);
        }
    }

    public function test_parallel_bill_creation_cannot_assign_the_same_order_twice(): void
    {
        if (
            DB::connection()->getDriverName() !== 'pgsql'
            || ! filter_var(env('AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS'), FILTER_VALIDATE_BOOLEAN)
        ) {
            $this->markTestSkipped('Requires the explicitly enabled isolated PostgreSQL test database.');
        }

        $database = (string) config('database.connections.'.config('database.default').'.database');
        $this->assertMatchesRegularExpression('/(^|_)test($|_)/i', $database);

        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'currency' => $restaurant->currency,
            'subtotal' => '25.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '25.00',
        ]);
        $environment = getenv();
        $this->assertIsArray($environment);
        $environment = $this->workerEnvironment($restaurant, $table, $order, $actor);

        try {
            $this->runConcurrentWorkers($environment, ['create_bill', 'create_bill']);

            $this->assertSame(1, TableBillOrder::query()->where('order_id', $order->id)->count());
            $this->assertSame(1, TableBill::query()->where('restaurant_id', $restaurant->id)->count());
        } finally {
            $this->cleanupFixture($restaurant, $table, $order, $actor);
        }
    }

    public function test_unavailable_adjustment_racing_bill_creation_never_snapshots_a_stale_total(): void
    {
        if (
            DB::connection()->getDriverName() !== 'pgsql'
            || ! filter_var(env('AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS'), FILTER_VALIDATE_BOOLEAN)
        ) {
            $this->markTestSkipped('Requires the explicitly enabled isolated PostgreSQL test database.');
        }

        $database = (string) config('database.connections.'.config('database.default').'.database');
        $this->assertMatchesRegularExpression('/(^|_)test($|_)/i', $database);

        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create();
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Placed,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'currency' => $restaurant->currency,
            'subtotal' => '30.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '30.00',
        ]);
        $unavailableItem = OrderItem::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'product_name' => 'Unavailable concurrency item',
            'quantity' => 1,
            'served_quantity' => 0,
            'unit_price' => '10.00',
            'line_total' => '10.00',
        ]);
        OrderItem::query()->create([
            'restaurant_id' => $restaurant->id,
            'order_id' => $order->id,
            'product_name' => 'Remaining concurrency item',
            'quantity' => 1,
            'served_quantity' => 0,
            'unit_price' => '20.00',
            'line_total' => '20.00',
        ]);
        $environment = $this->workerEnvironment($restaurant, $table, $order, $actor);
        $environment['TABLE_BILL_WORKER_ITEM_ID'] = $unavailableItem->id;

        try {
            $this->runConcurrentWorkers($environment, ['create_bill', 'mark_unavailable']);

            $membership = TableBillOrder::query()->where('order_id', $order->id)->firstOrFail();
            $exception = OrderItemException::query()->where('order_id', $order->id)->first();
            $expectedTotal = $exception === null ? '30.00' : '20.00';
            $this->assertSame($expectedTotal, $membership->total);
            $this->assertSame($expectedTotal, $order->fresh()->total);
            $this->assertSame(
                $exception === null ? 0 : 1,
                OrderItemException::query()->where('order_id', $order->id)->count(),
            );
        } finally {
            $this->cleanupExceptionRaceFixture($restaurant, $table, $order, $actor);
        }
    }

    public function test_bill_creation_racing_with_table_release_never_leaves_an_open_bill_on_an_available_table(): void
    {
        if (
            DB::connection()->getDriverName() !== 'pgsql'
            || ! filter_var(env('AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS'), FILTER_VALIDATE_BOOLEAN)
        ) {
            $this->markTestSkipped('Requires the explicitly enabled isolated PostgreSQL test database.');
        }

        $database = (string) config('database.connections.'.config('database.default').'.database');
        $this->assertMatchesRegularExpression('/(^|_)test($|_)/i', $database);

        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create([
            'status' => RestaurantTableStatus::Occupied,
        ]);
        $actor = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'currency' => $restaurant->currency,
            'subtotal' => '25.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '25.00',
        ]);
        $environment = $this->workerEnvironment($restaurant, $table, $order, $actor);

        try {
            $this->runConcurrentWorkers($environment, ['create_bill', 'release_table']);

            $openBillExists = TableBill::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('restaurant_table_id', $table->id)
                ->where('status', 'open')
                ->exists();
            $this->assertFalse(
                $table->fresh()->status === RestaurantTableStatus::Available && $openBillExists,
            );
            $this->assertTrue($openBillExists);
        } finally {
            $this->cleanupFixture($restaurant, $table, $order, $actor);
        }
    }

    public function test_parallel_counter_payments_cannot_over_allocate_a_table_bill(): void
    {
        if (
            DB::connection()->getDriverName() !== 'pgsql'
            || ! filter_var(env('AMARMENU_RUN_POSTGRES_CONCURRENCY_TESTS'), FILTER_VALIDATE_BOOLEAN)
        ) {
            $this->markTestSkipped('Requires the explicitly enabled isolated PostgreSQL test database.');
        }

        $database = (string) config('database.connections.'.config('database.default').'.database');
        $this->assertMatchesRegularExpression('/(^|_)test($|_)/i', $database);

        $restaurant = Restaurant::factory()->active()->create();
        $table = RestaurantTable::factory()->for($restaurant)->create([
            'status' => RestaurantTableStatus::PaymentPending,
        ]);
        $firstCashier = User::factory()->create();
        $secondCashier = User::factory()->create();
        $order = Order::factory()->for($restaurant)->create([
            'restaurant_table_id' => $table->id,
            'fulfillment_type' => FulfillmentType::DineIn,
            'status' => OrderStatus::Served,
            'payment_status' => OrderPaymentStatus::Unpaid,
            'currency' => $restaurant->currency,
            'subtotal' => '100.00',
            'discount_amount' => '0.00',
            'tax_amount' => '0.00',
            'service_charge_amount' => '0.00',
            'total' => '100.00',
        ]);
        $bill = TableBill::factory()->forTable($table)->create(['status' => 'open']);
        $membership = TableBillOrder::factory()->forBillAndOrder($bill, $order)->create();
        $environment = $this->workerEnvironment($restaurant, $table, $order, $firstCashier);
        $environment['TABLE_BILL_WORKER_BILL_ID'] = $bill->id;
        $environment['TABLE_BILL_WORKER_MEMBERSHIP_ID'] = $membership->id;
        $environment['TABLE_BILL_WORKER_SECOND_ACTOR_ID'] = $secondCashier->id;

        $this->runConcurrentWorkers($environment, ['record_payment_first', 'record_payment_second']);

        $this->assertSame(
            '70.00',
            (string) DB::table('payment_allocations')
                ->where('table_bill_id', $bill->id)
                ->sum('amount'),
        );
        $this->assertSame(1, DB::table('counter_payments')->where('table_bill_id', $bill->id)->count());
        $this->assertSame(1, DB::table('financial_ledger_entries')->where('table_bill_id', $bill->id)->count());
        $this->assertSame('70.00', (string) DB::table('counter_payments')->where('table_bill_id', $bill->id)->sum('amount'));
        $this->assertSame('100.00', (string) DB::table('table_bill_orders')->where('id', $membership->id)->value('total'));
    }

    public function test_worker_can_attempt_bill_assignment(): void
    {
        $restaurantId = env('TABLE_BILL_WORKER_RESTAURANT_ID');
        $tableId = env('TABLE_BILL_WORKER_TABLE_ID');
        $orderId = env('TABLE_BILL_WORKER_ORDER_ID');
        $actorId = env('TABLE_BILL_WORKER_ACTOR_ID');

        if (! $restaurantId || ! $tableId || ! $orderId || ! $actorId) {
            $this->markTestSkipped('This test is run only as a worker of the PostgreSQL concurrency test.');
        }

        $this->awaitWorkerBarrier();
        try {
            $restaurant = Restaurant::query()->findOrFail($restaurantId);
            $table = RestaurantTable::query()->findOrFail($tableId);
            $actor = User::query()->findOrFail($actorId);

            if (env('TABLE_BILL_WORKER_ACTION') === 'release_table') {
                app(OrderWorkflowService::class)->updateTableStatus(
                    $table,
                    RestaurantTableStatus::Available,
                    $actor,
                );

                return;
            }

            if (env('TABLE_BILL_WORKER_ACTION') === 'complete_order') {
                app(OrderWorkflowService::class)->legacyTransition(
                    $order = Order::query()
                        ->where('restaurant_id', $restaurant->id)
                        ->whereKey($orderId)
                        ->firstOrFail(),
                    OrderStatus::Completed,
                    $actor,
                );

                return;
            }

            if (str_starts_with((string) env('TABLE_BILL_WORKER_ACTION'), 'record_payment_')) {
                $action = (string) env('TABLE_BILL_WORKER_ACTION');
                $paymentActorId = $action === 'record_payment_second'
                    ? env('TABLE_BILL_WORKER_SECOND_ACTOR_ID')
                    : $actorId;
                $paymentActor = User::query()->findOrFail($paymentActorId);
                $bill = TableBill::query()->where('restaurant_id', $restaurant->id)
                    ->whereKey(env('TABLE_BILL_WORKER_BILL_ID'))
                    ->firstOrFail();

                app(CounterPaymentService::class)->record(
                    $restaurant,
                    $bill,
                    [
                        'method' => 'cash',
                        'amount' => '70.00',
                        'allocations' => [['order_id' => $orderId, 'amount' => '70.00']],
                    ],
                    $paymentActor,
                    'concurrent-payment-'.$action,
                );

                return;
            }

            if (env('TABLE_BILL_WORKER_ACTION') === 'mark_unavailable') {
                $item = OrderItem::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('order_id', $orderId)
                    ->whereKey(env('TABLE_BILL_WORKER_ITEM_ID'))
                    ->firstOrFail();
                app(OrderItemExceptionService::class)->markUnavailable(
                    Order::query()
                        ->where('restaurant_id', $restaurant->id)
                        ->whereKey($orderId)
                        ->firstOrFail(),
                    $item,
                    $actor,
                    'Concurrent customer unavailable-item confirmation.',
                    'phone',
                );

                return;
            }

            app(TableBillService::class)->create($restaurant, $tableId, [$orderId], $actor);
        } catch (TableBillConflictException|ValidationException) {
            return;
        }
    }

    /**
     * @return array<string, string>
     */
    private function workerEnvironment(
        Restaurant $restaurant,
        RestaurantTable $table,
        Order $order,
        User $actor,
    ): array {
        $environment = getenv();
        $this->assertIsArray($environment);
        $environment['TABLE_BILL_WORKER_RESTAURANT_ID'] = $restaurant->id;
        $environment['TABLE_BILL_WORKER_TABLE_ID'] = $table->id;
        $environment['TABLE_BILL_WORKER_ORDER_ID'] = $order->id;
        $environment['TABLE_BILL_WORKER_ACTOR_ID'] = $actor->id;

        return $environment;
    }

    /**
     * @param  list<string>  $actions
     * @param  array<string, string>  $environment
     */
    private function runConcurrentWorkers(array $environment, array $actions): void
    {
        $command = [
            PHP_BINARY,
            base_path('artisan'),
            'test',
            'tests/Feature/Orders/TableBillConcurrencyTest.php',
            '--filter=worker_can_attempt_bill_assignment',
            '--no-ansi',
        ];
        $descriptors = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];
        $workers = [];
        $barrierDirectory = sys_get_temp_dir().'/amarmenu-table-bill-race-'.Str::uuid();
        $this->assertTrue(mkdir($barrierDirectory, 0700));

        try {
            foreach ($actions as $action) {
                $pipes = [];
                $workerEnvironment = [
                    ...$environment,
                    'TABLE_BILL_WORKER_ACTION' => $action,
                    'TABLE_BILL_WORKER_BARRIER' => $barrierDirectory,
                ];
                $process = proc_open($command, $descriptors, $pipes, base_path(), $workerEnvironment);
                $this->assertIsResource($process);
                fclose($pipes[0]);
                $workers[] = ['process' => $process, 'pipes' => $pipes];
            }

            $readyPath = $barrierDirectory.'/ready';
            $deadline = microtime(true) + 15;
            $readyCount = 0;
            do {
                if (is_file($readyPath)) {
                    $readyCount = (int) file_get_contents($readyPath);
                }

                if ($readyCount === count($actions)) {
                    break;
                }

                usleep(10000);
            } while (microtime(true) < $deadline);

            $this->assertSame(count($actions), $readyCount, 'All workers must reach the start barrier.');
            file_put_contents($barrierDirectory.'/go', 'go');

            foreach ($workers as $worker) {
                $stdout = stream_get_contents($worker['pipes'][1]);
                $stderr = stream_get_contents($worker['pipes'][2]);
                fclose($worker['pipes'][1]);
                fclose($worker['pipes'][2]);
                $this->assertSame(
                    0,
                    proc_close($worker['process']),
                    "Concurrent worker failed.\n{$stdout}\n{$stderr}",
                );
            }
        } finally {
            foreach ($workers as $worker) {
                foreach ([1, 2] as $pipeIndex) {
                    if (isset($worker['pipes'][$pipeIndex]) && is_resource($worker['pipes'][$pipeIndex])) {
                        fclose($worker['pipes'][$pipeIndex]);
                    }
                }

                if (is_resource($worker['process'])) {
                    proc_terminate($worker['process']);
                    proc_close($worker['process']);
                }
            }

            foreach (['ready', 'go'] as $file) {
                $path = $barrierDirectory.'/'.$file;
                if (is_file($path)) {
                    unlink($path);
                }
            }
            rmdir($barrierDirectory);
        }
    }

    private function awaitWorkerBarrier(): void
    {
        $barrierDirectory = env('TABLE_BILL_WORKER_BARRIER');
        if (! is_string($barrierDirectory) || $barrierDirectory === '') {
            return;
        }

        $readyFile = fopen($barrierDirectory.'/ready', 'c+');
        $this->assertIsResource($readyFile);
        flock($readyFile, LOCK_EX);
        rewind($readyFile);
        $readyCount = (int) stream_get_contents($readyFile);
        ftruncate($readyFile, 0);
        rewind($readyFile);
        fwrite($readyFile, (string) ($readyCount + 1));
        fflush($readyFile);
        flock($readyFile, LOCK_UN);
        fclose($readyFile);

        $deadline = microtime(true) + 15;
        while (! is_file($barrierDirectory.'/go') && microtime(true) < $deadline) {
            usleep(10000);
        }

        $this->assertFileExists($barrierDirectory.'/go', 'The parent process must release the start barrier.');
    }

    private function cleanupFixture(
        Restaurant $restaurant,
        RestaurantTable $table,
        Order $order,
        User $actor,
    ): void {
        DB::purge((string) config('database.default'));
        TableBill::query()->where('restaurant_id', $restaurant->id)->delete();
        AuditLog::query()->where('restaurant_id', $restaurant->id)->delete();
        $order->delete();
        $table->delete();
        $restaurant->delete();
        $actor->delete();
    }

    private function cleanupCompletionFixture(
        Restaurant $restaurant,
        RestaurantTable $table,
        Order $order,
        User $actor,
    ): void {
        DB::purge((string) config('database.default'));
        DB::unprepared('ALTER TABLE sale_recognitions DISABLE TRIGGER prevent_sale_recognitions_mutation');
        SaleRecognition::query()->where('order_id', $order->id)->delete();
        DB::unprepared('ALTER TABLE sale_recognitions ENABLE TRIGGER prevent_sale_recognitions_mutation');
        DB::unprepared('ALTER TABLE order_receipts DISABLE TRIGGER prevent_order_receipts_mutation');
        OrderReceipt::query()->where('order_id', $order->id)->delete();
        DB::unprepared('ALTER TABLE order_receipts ENABLE TRIGGER prevent_order_receipts_mutation');
        OrderStatusHistory::query()->where('order_id', $order->id)->delete();
        AuditLog::query()->where('restaurant_id', $restaurant->id)->delete();
        $order->delete();
        $table->delete();
        KitchenStation::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('name', 'Completion concurrency station')
            ->delete();
        $restaurant->delete();
        $actor->delete();
    }

    private function cleanupExceptionRaceFixture(
        Restaurant $restaurant,
        RestaurantTable $table,
        Order $order,
        User $actor,
    ): void {
        DB::purge((string) config('database.default'));
        DB::unprepared('ALTER TABLE order_item_exceptions DISABLE TRIGGER prevent_order_item_exceptions_mutation');
        OrderItemException::query()->where('order_id', $order->id)->delete();
        DB::unprepared('ALTER TABLE order_item_exceptions ENABLE TRIGGER prevent_order_item_exceptions_mutation');
        DB::table('order_item_status_histories')->where('order_id', $order->id)->delete();
        DB::table('realtime_outbox_events')
            ->where('aggregate_type', 'order')
            ->where('aggregate_id', $order->id)
            ->delete();
        TableBill::query()->where('restaurant_id', $restaurant->id)->delete();
        AuditLog::query()->where('restaurant_id', $restaurant->id)->delete();
        $order->delete();
        $table->delete();
        $restaurant->delete();
        $actor->delete();
    }
}
