import {
  AnalyticsIcon,
  CloseIcon,
  DashboardIcon,
  MarkIcon,
  TransactionsIcon,
  WarningNavIcon,
} from "./Icons.tsx";

export type SectionId = "overview" | "analytics" | "transactions" | "warnings";

type Props = {
  open: boolean;
  active: SectionId;
  warningCount: number;
  onNavigate: (id: SectionId) => void;
  onClose: () => void;
};

const OVERVIEW: Array<{ id: SectionId; label: string; icon: typeof DashboardIcon }> = [
  { id: "overview", label: "Dashboard", icon: DashboardIcon },
  { id: "analytics", label: "Analytics", icon: AnalyticsIcon },
];

export function Sidebar({ open, active, warningCount, onNavigate, onClose }: Props) {
  return (
    <aside className={`sidebar ${open ? "is-open" : ""}`} aria-label="Dashboard sections">
      <div className="flex items-center justify-between px-1">
        <div className="nav-brand !pb-0">
          <MarkIcon className="h-9 w-9 text-[var(--green)]" />
          <div>
            <p className="text-sm font-semibold tracking-wide text-white">Nenu</p>
            <p className="text-xs text-[var(--muted)]">Money</p>
          </div>
        </div>
        <button
          type="button"
          className="btn h-10 w-10 min-w-10 p-0 lg:hidden"
          aria-label="Close menu"
          onClick={onClose}
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <p className="nav-group">Overview</p>
      <div className="nav-list">
        {OVERVIEW.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-link ${active === item.id ? "is-active" : ""}`}
            aria-current={active === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      <p className="nav-group">Finance</p>
      <div className="nav-list">
        <button
          type="button"
          className={`nav-link ${active === "transactions" ? "is-active" : ""}`}
          aria-current={active === "transactions" ? "page" : undefined}
          onClick={() => onNavigate("transactions")}
        >
          <TransactionsIcon className="h-4 w-4" />
          Transactions
        </button>
        <button
          type="button"
          className={`nav-link ${active === "warnings" ? "is-active" : ""}`}
          aria-current={active === "warnings" ? "page" : undefined}
          onClick={() => onNavigate("warnings")}
        >
          <WarningNavIcon className="h-4 w-4" />
          Import warnings
          {warningCount > 0 ? <span className="nav-badge">{warningCount}</span> : null}
        </button>
      </div>
    </aside>
  );
}
