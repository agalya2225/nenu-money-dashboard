import type { ReactNode } from "react";
import type { SummaryResponse } from "../api.ts";
import { formatPaise, formatYearMonth } from "../lib/formatMoney.ts";
import { CountIcon, ExpenseIcon, IncomeIcon, NetIcon } from "./Icons.tsx";

type Props = {
  summary: SummaryResponse;
  transactionCount: number | null;
};

function Card({
  label,
  value,
  meta,
  icon,
  hero,
  negative,
}: {
  label: string;
  value: string;
  meta: string;
  icon: ReactNode;
  hero?: boolean;
  negative?: boolean;
}) {
  const tone = hero ? (negative ? "stat-card-negative" : "stat-card-hero") : "";
  return (
    <article className={`stat-card ${tone}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="stat-label">{label}</p>
        <span className="icon-well">{icon}</span>
      </div>
      <p className="stat-value">{value}</p>
      <p className="stat-meta">{meta}</p>
    </article>
  );
}

export function SummaryCards({ summary, transactionCount }: Props) {
  const period = `${formatYearMonth(summary.from.slice(0, 7))} – ${formatYearMonth(summary.to.slice(0, 7))}`;
  const account =
    summary.account === "bank" ? "Bank" : summary.account === "card" ? "Card" : "All accounts";
  const meta = `${account} · ${period}`;

  return (
    <section aria-labelledby="summary-heading">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="summary-heading" className="panel-title">
          Summary
        </h2>
        <p className="text-sm text-[var(--muted)]">{meta}</p>
      </div>
      <div className="stat-grid">
        <Card
          label="Income"
          value={formatPaise(summary.incomeMinor)}
          meta="Kind = income"
          icon={<IncomeIcon className="h-5 w-5" />}
          hero
        />
        <Card
          label="Expenses"
          value={formatPaise(summary.expensesMinor)}
          meta="Expense + fee − refund"
          icon={<ExpenseIcon className="h-5 w-5" />}
        />
        <Card
          label="Net"
          value={formatPaise(summary.netMinor)}
          meta="Income − expenses"
          icon={<NetIcon className="h-5 w-5" />}
          hero={summary.netMinor < 0}
          negative={summary.netMinor < 0}
        />
        <Card
          label="Transactions"
          value={transactionCount == null ? "—" : transactionCount.toLocaleString()}
          meta="Imported into SQLite"
          icon={<CountIcon className="h-5 w-5" />}
        />
      </div>
    </section>
  );
}
