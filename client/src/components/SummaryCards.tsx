import type { SummaryResponse } from "../api.ts";
import { formatPaise, formatYearMonth } from "../lib/formatMoney.ts";

type Props = {
  summary: SummaryResponse;
};

function Card({
  label,
  amountMinor,
  tone,
}: {
  label: string;
  amountMinor: number;
  tone: "income" | "expense" | "net";
}) {
  const color =
    tone === "income"
      ? "text-emerald-700"
      : tone === "expense"
        ? "text-slate-900"
        : amountMinor >= 0
          ? "text-emerald-700"
          : "text-red-700";

  return (
    <div className="panel px-5 py-4">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${color}`}>
        {formatPaise(amountMinor)}
      </p>
    </div>
  );
}

export function SummaryCards({ summary }: Props) {
  const period = `${formatYearMonth(summary.from.slice(0, 7))} to ${formatYearMonth(summary.to.slice(0, 7))}`;
  const account =
    summary.account === "bank" ? "Bank" : summary.account === "card" ? "Card" : "All accounts";

  return (
    <section aria-labelledby="summary-heading">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="summary-heading" className="panel-title">
          Summary
        </h2>
        <p className="text-sm text-slate-500">
          {account}
          <span className="mx-1.5 text-slate-300">·</span>
          {period}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        <Card label="Income" amountMinor={summary.incomeMinor} tone="income" />
        <Card label="Expenses" amountMinor={summary.expensesMinor} tone="expense" />
        <Card label="Net" amountMinor={summary.netMinor} tone="net" />
      </div>
    </section>
  );
}
