export const ASSIGNMENT_FROM = "2025-12-01";
export const ASSIGNMENT_TO = "2026-11-30";

export type AccountFilter = "all" | "bank" | "card";
export type PeriodFilter = "all" | "custom";

type Props = {
  account: AccountFilter;
  period: PeriodFilter;
  customFrom: string;
  customTo: string;
  search: string;
  onAccountChange: (account: AccountFilter) => void;
  onPeriodChange: (period: PeriodFilter) => void;
  onCustomFromChange: (value: string) => void;
  onCustomToChange: (value: string) => void;
  onSearchChange: (value: string) => void;
};

export function DashboardFilters({
  account,
  period,
  customFrom,
  customTo,
  search,
  onAccountChange,
  onPeriodChange,
  onCustomFromChange,
  onCustomToChange,
  onSearchChange,
}: Props) {
  return (
    <section className="panel" aria-labelledby="filters-heading">
      <header className="panel-header">
        <h2 id="filters-heading" className="panel-title">
          Filters
        </h2>
        <p className="panel-copy">
          Account and dates apply to the summary, monthly table, category chart, and transaction
          list. Search only filters the transaction list.
        </p>
      </header>

      <div className="grid gap-4 px-4 py-4 sm:px-6 md:grid-cols-3">
        <label className="field-label">
          Account
          <select
            className="field-control"
            value={account}
            onChange={(event) => onAccountChange(event.target.value as AccountFilter)}
          >
            <option value="all">All accounts</option>
            <option value="bank">Bank</option>
            <option value="card">Card</option>
          </select>
        </label>

        <label className="field-label">
          Period
          <select
            className="field-control"
            value={period}
            onChange={(event) => onPeriodChange(event.target.value as PeriodFilter)}
          >
            <option value="all">All time (Dec 2025 – Nov 2026)</option>
            <option value="custom">Custom date range</option>
          </select>
        </label>

        <label className="field-label">
          Search transactions
          <input
            type="search"
            className="field-control"
            placeholder="Description, merchant, bank, or card"
            value={search}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </label>
      </div>

      {period === "custom" ? (
        <div className="grid gap-4 border-t border-slate-100 px-4 py-4 sm:grid-cols-2 sm:px-6">
          <label className="field-label">
            From
            <input
              type="date"
              className="field-control"
              value={customFrom}
              onChange={(event) => onCustomFromChange(event.target.value)}
            />
          </label>
          <label className="field-label">
            To
            <input
              type="date"
              className="field-control"
              value={customTo}
              onChange={(event) => onCustomToChange(event.target.value)}
            />
          </label>
        </div>
      ) : null}
    </section>
  );
}
