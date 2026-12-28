import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthTotals } from "../api.ts";
import { formatPaise, formatYearMonth } from "../lib/formatMoney.ts";
import { StatusBanner } from "./StatusBanner.tsx";

type Props = {
  months: MonthTotals[];
  selectedMonth: string | null;
  onMonthSelect: (month: string) => void;
};

function shortMonth(yearMonth: string): string {
  return formatYearMonth(yearMonth).slice(0, 3);
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: string; value?: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) {
    return null;
  }
  const income = payload.find((row) => row.dataKey === "incomeMinor")?.value ?? 0;
  const expenses = payload.find((row) => row.dataKey === "expensesMinor")?.value ?? 0;
  return (
    <div className="chart-tooltip">
      <p className="font-semibold text-white">{label}</p>
      <p className="mt-1 tabular-nums text-[var(--green)]">Income {formatPaise(income)}</p>
      <p className="tabular-nums text-rose-300">Expenses {formatPaise(expenses)}</p>
      <p className="mt-1 text-xs text-[var(--muted)]">Use the table to list that month</p>
    </div>
  );
}

export function MonthlyTotals({ months, selectedMonth, onMonthSelect }: Props) {
  const chartRows = months.map((row) => ({
    ...row,
    label: shortMonth(row.month),
  }));

  return (
    <section className="panel h-full" aria-labelledby="monthly-heading">
      <header className="panel-header">
        <div>
          <h2 id="monthly-heading" className="panel-title">
            Cash flow
          </h2>
          <p className="panel-copy">
            Transfers are excluded. Refunds reduce expenses. Choose a month to list its
            transactions.
          </p>
        </div>
        <p className="text-xs font-semibold text-[var(--muted)]">
          <span className="mr-3 text-[var(--green)]">● Income</span>
          <span className="text-rose-300">● Expenses</span>
        </p>
      </header>

      {months.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner tone="empty" title="No months in this range" />
        </div>
      ) : (
        <>
          <div className="px-2 py-4 sm:px-4">
            <div className="h-56 w-full sm:h-64" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22e39a" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22e39a" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#fb7185" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#fb7185" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgb(255 255 255 / 0.06)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#8b97b0" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(value: number) => formatPaise(value)}
                    tick={{ fontSize: 10, fill: "#8b97b0" }}
                    axisLine={false}
                    tickLine={false}
                    width={78}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="incomeMinor"
                    stroke="#22e39a"
                    fill="url(#incomeFill)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="expensesMinor"
                    stroke="#fb7185"
                    fill="url(#expenseFill)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="table-wrap border-t border-[var(--line)]">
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
              <tbody className="divide-y divide-[var(--line)]">
                {months.map((row) => {
                  const selected = selectedMonth === row.month;
                  return (
                    <tr key={row.month} className={selected ? "row-selected" : undefined}>
                      <th scope="row" className="font-medium text-white">
                        <button
                          type="button"
                          className="-mx-2 rounded-md px-2 py-2 text-left font-medium hover:bg-white/5"
                          aria-pressed={selected}
                          aria-label={`${selected ? "Clear filter for" : "Show transactions for"} ${formatYearMonth(row.month)}`}
                          onClick={() => onMonthSelect(row.month)}
                        >
                          {formatYearMonth(row.month)}
                        </button>
                      </th>
                      <td className="whitespace-nowrap text-right tabular-nums text-[var(--green)]">
                        {formatPaise(row.incomeMinor)}
                      </td>
                      <td className="whitespace-nowrap text-right tabular-nums">
                        {formatPaise(row.expensesMinor)}
                      </td>
                      <td
                        className={`whitespace-nowrap text-right tabular-nums ${
                          row.netMinor >= 0 ? "text-[var(--green)]" : "text-rose-300"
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
        </>
      )}
    </section>
  );
}
