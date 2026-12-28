import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategorySummaryResponse } from "../api.ts";
import { formatPaise } from "../lib/formatMoney.ts";
import { StatusBanner } from "./StatusBanner.tsx";

type Props = {
  summary: CategorySummaryResponse;
  selectedCategory: string | null;
  onCategorySelect: (category: string) => void;
};

const PIE_COLORS = [
  "#22e39a",
  "#2dd4bf",
  "#38bdf8",
  "#818cf8",
  "#fbbf24",
  "#fb7185",
  "#a3e635",
  "#34d399",
  "#60a5fa",
  "#c084fc",
];

function formatShare(shareBps: number): string {
  return `${(shareBps / 100).toFixed(1)}%`;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { category: string; amountMinor: number; shareBps: number } }>;
}) {
  if (!active || !payload?.[0]) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="font-semibold text-white">{row.category}</p>
      <p className="mt-0.5 tabular-nums text-[var(--muted)]">
        {formatPaise(row.amountMinor)} · {formatShare(row.shareBps)}
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">Click to list these transactions</p>
    </div>
  );
}

export function ExpenseByCategory({ summary, selectedCategory, onCategorySelect }: Props) {
  const chartRows = summary.categories;

  return (
    <section className="panel h-full" aria-labelledby="category-heading">
      <header className="panel-header">
        <div>
          <h2 id="category-heading" className="panel-title">
            Spending
          </h2>
          <p className="panel-copy">
            Expense + fee − refund. {formatPaise(summary.expensesMinor)} total. Use a slice or
            table row to list that category.
          </p>
        </div>
      </header>

      {chartRows.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner tone="empty" title="No expenses in this period">
            Transfers and income are omitted from this chart.
          </StatusBanner>
        </div>
      ) : (
        <>
          <div className="grid gap-2 px-3 py-4 sm:px-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-1 2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative mx-auto h-52 w-full max-w-xs" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartRows}
                    dataKey="amountMinor"
                    nameKey="category"
                    innerRadius={58}
                    outerRadius={86}
                    paddingAngle={2}
                    stroke="rgba(7,11,20,0.8)"
                    style={{ cursor: "pointer" }}
                    onClick={(_, index) => {
                      const row = chartRows[index];
                      if (row) {
                        onCategorySelect(row.category);
                      }
                    }}
                  >
                    {chartRows.map((row, index) => (
                      <Cell
                        key={row.category}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                        opacity={selectedCategory && selectedCategory !== row.category ? 0.35 : 1}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-[11px] font-semibold tracking-wide text-[var(--muted)] uppercase">
                  Total
                </p>
                <p className="text-sm font-semibold tabular-nums text-white">
                  {formatPaise(summary.expensesMinor)}
                </p>
              </div>
            </div>

            <ul className="max-h-52 space-y-1 overflow-auto pr-1">
              {chartRows.map((row, index) => {
                const selected = selectedCategory === row.category;
                return (
                  <li key={row.category}>
                    <button
                      type="button"
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${
                        selected ? "bg-white/5" : "hover:bg-white/5"
                      }`}
                      aria-pressed={selected}
                      onClick={() => onCategorySelect(row.category)}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}
                      />
                      <span className="min-w-0 flex-1 truncate text-[#d5deee]">{row.category}</span>
                      <span className="shrink-0 tabular-nums text-[var(--muted)]">
                        {formatShare(row.shareBps)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="table-wrap border-t border-[var(--line)]">
            <table className="data-table min-w-[28rem]">
              <caption className="sr-only">
                Expense totals by category. Each category name filters the transaction list.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col" className="text-right">
                    Amount
                  </th>
                  <th scope="col" className="text-right">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {summary.categories.map((row) => {
                  const selected = selectedCategory === row.category;
                  return (
                    <tr key={row.category} className={selected ? "row-selected" : undefined}>
                      <th scope="row" className="font-medium text-white">
                        <button
                          type="button"
                          className="-mx-2 rounded-md px-2 py-2 text-left font-medium hover:bg-white/5"
                          aria-pressed={selected}
                          aria-label={`${selected ? "Clear filter for" : "Show transactions for"} ${row.category}`}
                          onClick={() => onCategorySelect(row.category)}
                        >
                          {row.category}
                        </button>
                      </th>
                      <td className="whitespace-nowrap text-right tabular-nums">
                        {formatPaise(row.amountMinor)}
                      </td>
                      <td className="whitespace-nowrap text-right tabular-nums text-[var(--muted)]">
                        {formatShare(row.shareBps)}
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
