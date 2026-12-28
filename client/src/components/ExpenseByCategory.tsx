import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CategorySummaryResponse } from "../api.ts";
import { formatPaise } from "../lib/formatMoney.ts";
import { StatusBanner } from "./StatusBanner.tsx";

type Props = {
  summary: CategorySummaryResponse;
  selectedCategory: string | null;
  onCategorySelect: (category: string) => void;
};

const BAR_COLORS = [
  "#0f766e",
  "#1d4ed8",
  "#7c3aed",
  "#b45309",
  "#be123c",
  "#0f766e",
  "#0369a1",
  "#4f46e5",
  "#a16207",
  "#334155",
];

function formatShare(shareBps: number): string {
  return `${(shareBps / 100).toFixed(1)}%`;
}

function categoryFromBarClick(row: unknown): string | null {
  if (!row || typeof row !== "object") {
    return null;
  }
  const category = "category" in row ? row.category : undefined;
  return typeof category === "string" ? category : null;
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
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
      <p className="font-medium text-slate-900">{row.category}</p>
      <p className="tabular-nums text-slate-700">
        {formatPaise(row.amountMinor)} · {formatShare(row.shareBps)}
      </p>
      <p className="mt-1 text-xs text-slate-500">Click to list these transactions</p>
    </div>
  );
}

export function ExpenseByCategory({ summary, selectedCategory, onCategorySelect }: Props) {
  const chartRows = summary.categories;

  return (
    <section className="panel" aria-labelledby="category-heading">
      <header className="panel-header">
        <h2 id="category-heading" className="panel-title">
          Expenses by category
        </h2>
        <p className="panel-copy">
          Same formula as the expense card: expense + fee − refund. Use a bar or a table row to
          list that category. {formatPaise(summary.expensesMinor)} total.
        </p>
      </header>

      {chartRows.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner tone="empty" title="No expenses in this period">
            Transfers and income are omitted from this chart.
          </StatusBanner>
        </div>
      ) : (
        <>
          <div className="px-2 py-4 sm:px-4">
            <div className="h-64 w-full sm:h-80 lg:h-[28rem]" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartRows}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
                  style={{ cursor: "pointer" }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(value: number) => formatPaise(value)}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={110}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar
                    dataKey="amountMinor"
                    radius={[0, 4, 4, 0]}
                    maxBarSize={28}
                    onClick={(row) => {
                      const category = categoryFromBarClick(row);
                      if (category) {
                        onCategorySelect(category);
                      }
                    }}
                  >
                    {chartRows.map((row, index) => (
                      <Cell
                        key={row.category}
                        fill={BAR_COLORS[index % BAR_COLORS.length]}
                        opacity={selectedCategory && selectedCategory !== row.category ? 0.35 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="table-wrap border-t border-slate-100">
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
              <tbody className="divide-y divide-slate-100">
                {summary.categories.map((row) => {
                  const selected = selectedCategory === row.category;
                  return (
                    <tr key={row.category} className={selected ? "bg-indigo-50" : undefined}>
                      <th scope="row" className="font-medium text-slate-900">
                        <button
                          type="button"
                          className="-mx-2 rounded-md px-2 py-2 text-left font-medium hover:bg-indigo-50"
                          aria-pressed={selected}
                          aria-label={`${selected ? "Clear filter for" : "Show transactions for"} ${row.category}`}
                          onClick={() => onCategorySelect(row.category)}
                        >
                          {row.category}
                        </button>
                      </th>
                      <td className="whitespace-nowrap text-right tabular-nums text-slate-900">
                        {formatPaise(row.amountMinor)}
                      </td>
                      <td className="whitespace-nowrap text-right tabular-nums text-slate-600">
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
