import type { MonthTotals } from "../api.ts";
import { formatPaise, formatYearMonth } from "../lib/formatMoney.ts";
import { StatusBanner } from "./StatusBanner.tsx";

type Props = {
  months: MonthTotals[];
  selectedMonth: string | null;
  onMonthSelect: (month: string) => void;
};

export function MonthlyTotals({ months, selectedMonth, onMonthSelect }: Props) {
  return (
    <section className="panel" aria-labelledby="monthly-heading">
      <header className="panel-header">
        <h2 id="monthly-heading" className="panel-title">
          Income and expenses by month
        </h2>
        <p className="panel-copy">
          Transfers are excluded. Refunds reduce expenses for that month. Choose a month to list
          its transactions.
        </p>
      </header>

      {months.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner tone="empty" title="No months in this range" />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">
              Monthly income, expenses and net. Each month name is a button that filters the
              transaction list.
            </caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col" className="text-right">
                  Income
                </th>
                <th scope="col" className="text-right">
                  Expenses
                </th>
                <th scope="col" className="text-right">
                  Net
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {months.map((row) => {
                const selected = selectedMonth === row.month;
                return (
                  <tr key={row.month} className={selected ? "bg-indigo-50" : undefined}>
                    <th scope="row" className="font-medium text-slate-900">
                      <button
                        type="button"
                        className="-mx-2 rounded-md px-2 py-2 text-left font-medium hover:bg-indigo-50"
                        aria-pressed={selected}
                        aria-label={`${selected ? "Clear filter for" : "Show transactions for"} ${formatYearMonth(row.month)}`}
                        onClick={() => onMonthSelect(row.month)}
                      >
                        {formatYearMonth(row.month)}
                      </button>
                    </th>
                    <td className="whitespace-nowrap text-right tabular-nums text-emerald-700">
                      {formatPaise(row.incomeMinor)}
                    </td>
                    <td className="whitespace-nowrap text-right tabular-nums text-slate-900">
                      {formatPaise(row.expensesMinor)}
                    </td>
                    <td
                      className={`whitespace-nowrap text-right tabular-nums ${
                        row.netMinor >= 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {formatPaise(row.netMinor)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
