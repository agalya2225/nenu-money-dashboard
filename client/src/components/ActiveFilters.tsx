import { formatYearMonth } from "../lib/formatMoney.ts";
import type { AccountFilter, PeriodFilter } from "./DashboardFilters.tsx";

type Chip = {
  id: string;
  label: string;
  onClear: () => void;
};

type Props = {
  account: AccountFilter;
  period: PeriodFilter;
  customFrom: string;
  customTo: string;
  search: string;
  month: string | null;
  category: string | null;
  onClearAccount: () => void;
  onClearPeriod: () => void;
  onClearSearch: () => void;
  onClearMonth: () => void;
  onClearCategory: () => void;
  onClearAll: () => void;
};

export function ActiveFilters({
  account,
  period,
  customFrom,
  customTo,
  search,
  month,
  category,
  onClearAccount,
  onClearPeriod,
  onClearSearch,
  onClearMonth,
  onClearCategory,
  onClearAll,
}: Props) {
  const chips: Chip[] = [];
  if (account !== "all") {
    chips.push({
      id: "account",
      label: `Account: ${account === "bank" ? "Bank" : "Card"}`,
      onClear: onClearAccount,
    });
  }
  if (period === "custom") {
    chips.push({
      id: "period",
      label: `Dates: ${customFrom} → ${customTo}`,
      onClear: onClearPeriod,
    });
  }
  if (search.trim()) {
    chips.push({
      id: "search",
      label: `Search: ${search.trim()}`,
      onClear: onClearSearch,
    });
  }
  if (month) {
    chips.push({
      id: "month",
      label: `Month: ${formatYearMonth(month)}`,
      onClear: onClearMonth,
    });
  }
  if (category) {
    chips.push({
      id: "category",
      label: `Category: ${category}`,
      onClear: onClearCategory,
    });
  }

  if (chips.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[rgb(34_227_154_/_0.25)] bg-[rgb(34_227_154_/_0.12)] px-3 py-1.5 text-sm font-medium text-[var(--green)]"
          aria-label={`Remove ${chip.label}`}
          onClick={chip.onClear}
        >
          {chip.label}
          <span aria-hidden="true" className="text-base leading-none">
            ×
          </span>
        </button>
      ))}
      <button type="button" className="btn" onClick={onClearAll}>
        Clear all filters
      </button>
    </div>
  );
}
