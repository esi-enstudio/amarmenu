<?php

namespace App\Support\Reports;

use App\Models\Restaurant;
use App\Models\TableBill;
use App\Support\DecimalAmount;
use App\Support\Orders\PaymentLedgerBalance;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class FinancialReportQuery
{
    public function __construct(private readonly PaymentLedgerBalance $balances) {}

    /**
     * @return array{
     *     range_days:int,
     *     period_start:string,
     *     period_end:string,
     *     currency:string,
     *     completed_orders:int,
     *     gross_sales:string,
     *     collections:string,
     *     outstanding_due:string,
     *     total_refunds:string,
     *     net_sales:string,
     *     discount_amount:string,
     *     tax_amount:string,
     *     service_charge_amount:string
     * }
     */
    public function summarize(Restaurant $restaurant, int $rangeDays): array
    {
        $endDay = CarbonImmutable::now($restaurant->timezone)->startOfDay();
        $startDay = $endDay->subDays($rangeDays - 1);
        $periodStart = $startDay->utc();
        $periodEndExclusive = $endDay->addDay()->utc();

        $sales = [
            'gross_sales' => 0,
            'discount_amount' => 0,
            'tax_amount' => 0,
            'service_charge_amount' => 0,
            'completed_orders' => 0,
        ];
        DB::table('sale_recognitions')
            ->where('restaurant_id', $restaurant->id)
            ->where('recognized_at', '>=', $periodStart)
            ->where('recognized_at', '<', $periodEndExclusive)
            ->orderBy('id')
            ->chunkById(500, function (Collection $recognitions) use (&$sales): void {
                foreach ($recognitions as $recognition) {
                    $sales['gross_sales'] = DecimalAmount::add(
                        $sales['gross_sales'],
                        DecimalAmount::minorUnits((string) $recognition->gross_amount),
                    );
                    $sales['discount_amount'] = DecimalAmount::add(
                        $sales['discount_amount'],
                        DecimalAmount::minorUnits((string) $recognition->discount_amount),
                    );
                    $sales['tax_amount'] = DecimalAmount::add(
                        $sales['tax_amount'],
                        DecimalAmount::minorUnits((string) $recognition->tax_amount),
                    );
                    $sales['service_charge_amount'] = DecimalAmount::add(
                        $sales['service_charge_amount'],
                        DecimalAmount::minorUnits((string) $recognition->service_charge_amount),
                    );
                    $sales['completed_orders']++;
                }
            });

        $ledger = ['collections' => 0, 'payment_reversals' => 0, 'total_refunds' => 0];
        DB::table('financial_ledger_entries')
            ->where('restaurant_id', $restaurant->id)
            ->whereIn('purpose', ['counter_collection', 'payment_reversal', 'counter_refund'])
            ->where('created_at', '>=', $periodStart)
            ->where('created_at', '<', $periodEndExclusive)
            ->orderBy('id')
            ->chunkById(500, function (Collection $entries) use (&$ledger): void {
                foreach ($entries as $entry) {
                    $key = match ([$entry->purpose, $entry->direction]) {
                        ['counter_collection', 'credit'] => 'collections',
                        ['payment_reversal', 'debit'] => 'payment_reversals',
                        ['counter_refund', 'debit'] => 'total_refunds',
                        default => null,
                    };
                    if ($key !== null) {
                        $ledger[$key] = DecimalAmount::add(
                            $ledger[$key],
                            DecimalAmount::minorUnits((string) $entry->amount),
                        );
                    }
                }
            });

        return [
            'range_days' => $rangeDays,
            'period_start' => $startDay->toDateString(),
            'period_end' => $endDay->toDateString(),
            'currency' => $restaurant->currency,
            'completed_orders' => $sales['completed_orders'],
            'gross_sales' => DecimalAmount::formatMinorUnits($sales['gross_sales']),
            'collections' => $this->subtractAmounts($ledger['collections'], $ledger['payment_reversals']),
            'outstanding_due' => $this->outstandingDue($restaurant),
            'total_refunds' => DecimalAmount::formatMinorUnits($ledger['total_refunds']),
            'net_sales' => $this->subtractAmounts($sales['gross_sales'], $ledger['total_refunds']),
            'discount_amount' => DecimalAmount::formatMinorUnits($sales['discount_amount']),
            'tax_amount' => DecimalAmount::formatMinorUnits($sales['tax_amount']),
            'service_charge_amount' => DecimalAmount::formatMinorUnits($sales['service_charge_amount']),
        ];
    }

    private function outstandingDue(Restaurant $restaurant): string
    {
        $due = 0;
        TableBill::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('status', 'open')
            ->orderBy('id')
            ->chunkById(100, function (Collection $bills) use (&$due): void {
                $this->balances->loadBillSummaries($bills);
                foreach ($bills as $bill) {
                    $due = DecimalAmount::add(
                        $due,
                        DecimalAmount::minorUnits($bill->getAttribute('financial_summary')['due_amount']),
                    );
                }
            });

        return DecimalAmount::formatMinorUnits($due);
    }

    private function subtractAmounts(int $left, int $right): string
    {
        $difference = $left - $right;

        return $difference < 0
            ? '-'.DecimalAmount::formatMinorUnits(abs($difference))
            : DecimalAmount::formatMinorUnits($difference);
    }
}
