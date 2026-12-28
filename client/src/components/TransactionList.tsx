import type { Transaction } from "../api.ts";
import { formatIsoDate, formatPaise } from "../lib/formatMoney.ts";
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons.tsx";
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

function pageItems(page: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 1) {
    return totalPages === 1 ? [1] : [];
  }
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) {
    items.push("ellipsis");
  }
  for (let n = start; n <= end; n += 1) {
    items.push(n);
  }
  if (end < totalPages - 1) {
    items.push("ellipsis");
  }
  items.push(totalPages);
  return items;
}

function sourceLabel(source: Transaction["categorySource"]): string {
  if (source === "user") {
    return "Corrected";
  }
  if (source === "card_label") {
    return "Card label";
  }
  return "Auto";
}

function AccountBadge({ accountId }: { accountId: Transaction["accountId"] }) {
  const isCard = accountId === "card";
  return (
    <span
      className={`chip ${
        isCard ? "bg-sky-400/15 text-sky-200" : "bg-[rgb(34_227_154_/_0.12)] text-[var(--green)]"
      }`}
    >
      {isCard ? "Card" : "Bank"}
    </span>
  );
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
    <div className="flex min-w-0 flex-col gap-1.5">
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
        className={`chip ${
          saving
            ? "bg-sky-400/15 text-sky-200"
            : row.categorySource === "user"
              ? "bg-[rgb(34_227_154_/_0.15)] text-[var(--green)]"
              : "bg-white/10 text-[var(--muted)]"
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
      id="transactions"
      className="panel"
      aria-labelledby="transactions-heading"
      aria-busy={busy}
    >
      <header className="panel-header">
        <div>
          <h2 id="transactions-heading" className="panel-title">
            Transactions
          </h2>
          <p className="panel-copy">
            Change a category with the dropdown. Corrected values are stored in SQLite and survive
            re-import. Highlighted rows were repaired during import.
          </p>
        </div>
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
          <ul className="space-y-3 p-4 md:hidden">
            {items.map((row) => (
              <li
                key={row.id}
                className={`rounded-xl border px-4 py-4 ${
                  row.importWarning
                    ? "border-amber-400/30 bg-amber-400/8"
                    : "border-[var(--line)] bg-[#0c1220]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-white">{formatIsoDate(row.postedOn)}</p>
                    <div className="mt-1.5">
                      <AccountBadge accountId={row.accountId} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-semibold tracking-[0.06em] text-[var(--muted)] uppercase">
                      {row.direction === "in" ? "In" : "Out"}
                    </p>
                    <p
                      className={`mt-0.5 text-base font-semibold tabular-nums ${
                        row.direction === "in" ? "text-[var(--green)]" : "text-white"
                      }`}
                    >
                      {formatPaise(row.amountMinor)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 break-words text-sm leading-6 text-[#d5deee]">{row.description}</p>
                {row.importWarning ? (
                  <p className="mt-2 rounded-lg bg-amber-400/15 px-2 py-1.5 text-xs leading-5 text-amber-100">
                    {row.importWarning}
                  </p>
                ) : null}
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
              <tbody className="divide-y divide-[var(--line)]">
                {items.map((row) => (
                  <tr key={row.id} className={row.importWarning ? "bg-amber-400/8" : undefined}>
                    <td className="whitespace-nowrap text-[var(--muted)]">
                      {formatIsoDate(row.postedOn)}
                    </td>
                    <td className="min-w-56 max-w-xl">
                      <div className="flex items-start gap-2">
                        {row.importWarning ? (
                          <span className="chip mt-0.5 shrink-0 bg-amber-400/20 text-amber-100 uppercase">
                            Warning
                          </span>
                        ) : null}
                        <span className="break-words font-medium text-white">{row.description}</span>
                      </div>
                      {row.importWarning ? (
                        <p className="mt-1 text-xs leading-5 text-amber-100/90">{row.importWarning}</p>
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
                    <td className="whitespace-nowrap">
                      <AccountBadge accountId={row.accountId} />
                    </td>
                    <td className="whitespace-nowrap text-right font-medium tabular-nums text-[var(--green)]">
                      {row.direction === "in" ? formatPaise(row.amountMinor) : ""}
                    </td>
                    <td className="whitespace-nowrap text-right font-medium tabular-nums text-white">
                      {row.direction === "out" ? formatPaise(row.amountMinor) : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <footer className="pager">
        <p className="pager-meta">
          {total === 0 ? (
            "No transactions"
          ) : (
            <>
              Showing <strong>{from}–{to}</strong> of <strong>{total}</strong>
            </>
          )}
        </p>
        {totalPages > 0 ? (
          <nav className="pager-controls" aria-label="Transaction pages">
            <button
              type="button"
              className="page-btn"
              disabled={page <= 1}
              aria-label="Previous page of transactions"
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
            {pageItems(page, totalPages).map((item, index) =>
              item === "ellipsis" ? (
                <span key={`ellipsis-${index}`} className="page-ellipsis" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`page-btn ${item === page ? "is-active" : ""}`}
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? "page" : undefined}
                  onClick={() => onPageChange(item)}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              className="page-btn"
              disabled={page >= totalPages}
              aria-label="Next page of transactions"
              onClick={() => onPageChange(page + 1)}
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </nav>
        ) : null}
      </footer>
    </section>
  );
}
