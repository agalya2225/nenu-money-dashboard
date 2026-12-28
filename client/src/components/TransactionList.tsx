import type { Transaction } from "../api.ts";
import { formatIsoDate, formatPaise } from "../lib/formatMoney.ts";
import { StatusBanner } from "./StatusBanner.tsx";

type Props = {
  items: Transaction[];
  page: number;
  total: number;
  totalPages: number;
  pageSize: number;
  categories: string[];
  savingId: number | null;
  hasActiveFilters: boolean;
  busy?: boolean;
  onPageChange: (page: number) => void;
  onCategoryChange: (id: number, category: string) => void;
};

function sourceLabel(source: Transaction["categorySource"]): string {
  if (source === "user") {
    return "Corrected";
  }
  if (source === "card_label") {
    return "Card label";
  }
  return "Auto";
}

function CategoryEditor({
  row,
  categories,
  saving,
  onCategoryChange,
}: {
  row: Transaction;
  categories: string[];
  saving: boolean;
  onCategoryChange: (id: number, category: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <select
        className="field-control mt-0 min-h-11 w-full max-w-full sm:max-w-52"
        value={row.category}
        disabled={saving}
        aria-label={`Category for ${row.description}`}
        onChange={(event) => onCategoryChange(row.id, event.target.value)}
      >
        {categories.includes(row.category) ? null : (
          <option value={row.category}>{row.category}</option>
        )}
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
      <span
        className={`w-fit rounded-full px-2 py-0.5 text-[11px] font-medium ${
          row.categorySource === "user"
            ? "bg-indigo-50 text-indigo-800"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        {saving ? "Saving…" : sourceLabel(row.categorySource)}
      </span>
    </div>
  );
}

export function TransactionList({
  items,
  page,
  total,
  totalPages,
  pageSize,
  categories,
  savingId,
  hasActiveFilters,
  busy = false,
  onPageChange,
  onCategoryChange,
}: Props) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <section
      id="transaction-list"
      className="panel"
      aria-labelledby="transactions-heading"
      aria-busy={busy}
    >
      <header className="panel-header">
        <h2 id="transactions-heading" className="panel-title">
          Transactions
        </h2>
        <p className="panel-copy">
          Change a category with the dropdown. Corrected values are stored in SQLite and survive
          re-import. Highlighted rows were repaired during import.
        </p>
      </header>

      {items.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner
            tone="empty"
            title={hasActiveFilters ? "No transactions match these filters" : "No transactions in this period"}
          >
            {hasActiveFilters ? "Clear a filter chip above or try a different search." : undefined}
          </StatusBanner>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 md:hidden">
            {items.map((row) => (
              <li
                key={row.id}
                className={`px-4 py-4 ${row.importWarning ? "bg-amber-50/70" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-slate-900">{formatIsoDate(row.postedOn)}</p>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {row.accountId === "card" ? "Card" : "Bank"}
                  </p>
                </div>
                <p className="mt-2 break-words text-sm leading-6 text-slate-800">{row.description}</p>
                {row.importWarning ? (
                  <p className="mt-2 rounded-lg bg-amber-100 px-2 py-1.5 text-xs leading-5 text-amber-950">
                    {row.importWarning}
                  </p>
                ) : null}
                <div className="mt-3 flex items-center justify-between gap-3 text-sm tabular-nums">
                  <span className="text-emerald-700">
                    {row.direction === "in" ? `In ${formatPaise(row.amountMinor)}` : ""}
                  </span>
                  <span className="text-slate-900">
                    {row.direction === "out" ? `Out ${formatPaise(row.amountMinor)}` : ""}
                  </span>
                </div>
                <div className="mt-3">
                  <CategoryEditor
                    row={row}
                    categories={categories}
                    saving={savingId === row.id}
                    onCategoryChange={onCategoryChange}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="table-wrap hidden md:block">
            <table className="data-table min-w-[56rem]">
              <caption className="sr-only">Paginated transactions for the current filters</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col">Category</th>
                  <th scope="col">Account</th>
                  <th scope="col" className="text-right">
                    In
                  </th>
                  <th scope="col" className="text-right">
                    Out
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row.id} className={row.importWarning ? "bg-amber-50/70" : undefined}>
                    <td className="whitespace-nowrap text-slate-600">{formatIsoDate(row.postedOn)}</td>
                    <td className="min-w-56 max-w-xl">
                      <div className="flex items-start gap-2">
                        {row.importWarning ? (
                          <span className="mt-0.5 inline-flex shrink-0 rounded-full bg-amber-200 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-950">
                            Warning
                          </span>
                        ) : null}
                        <span className="break-words text-slate-900">{row.description}</span>
                      </div>
                      {row.importWarning ? (
                        <p className="mt-1 text-xs leading-5 text-amber-900">{row.importWarning}</p>
                      ) : null}
                    </td>
                    <td>
                      <CategoryEditor
                        row={row}
                        categories={categories}
                        saving={savingId === row.id}
                        onCategoryChange={onCategoryChange}
                      />
                    </td>
                    <td className="whitespace-nowrap text-slate-600">
                      {row.accountId === "card" ? "Card" : "Bank"}
                    </td>
                    <td className="whitespace-nowrap text-right tabular-nums text-emerald-700">
                      {row.direction === "in" ? formatPaise(row.amountMinor) : ""}
                    </td>
                    <td className="whitespace-nowrap text-right tabular-nums text-slate-900">
                      {row.direction === "out" ? formatPaise(row.amountMinor) : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <footer className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          {total === 0 ? "0 of 0" : `${from}–${to} of ${total}`}
          {totalPages > 0 ? ` · Page ${page} of ${totalPages}` : ""}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn"
            disabled={page <= 1}
            aria-label="Previous page of transactions"
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn"
            disabled={page >= totalPages}
            aria-label="Next page of transactions"
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </div>
      </footer>
    </section>
  );
}
