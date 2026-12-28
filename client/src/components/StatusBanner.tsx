import type { ReactNode } from "react";

type Tone = "error" | "empty" | "loading";

type Props = {
  tone: Tone;
  title: string;
  children?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
};

const TONE_CLASS: Record<Tone, string> = {
  error: "border-red-200 bg-red-50 text-red-900",
  empty: "border-slate-200 bg-slate-50 text-slate-700",
  loading: "border-slate-200 bg-white text-slate-600",
};

export function StatusBanner({ tone, title, children, actionLabel, onAction }: Props) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
      className={`rounded-2xl border px-4 py-4 sm:px-6 ${TONE_CLASS[tone]}`}
    >
      <p className="font-medium">{title}</p>
      {children ? <p className="mt-1 text-sm leading-6 opacity-90">{children}</p> : null}
      {actionLabel && onAction ? (
        <button type="button" className="btn mt-3" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function SummarySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading summary" className="grid gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((key) => (
        <div key={key} className="panel px-5 py-4">
          <div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 h-8 w-36 animate-pulse rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

export function PanelSkeleton({ label }: { label: string }) {
  return (
    <section className="panel" aria-busy="true" aria-label={label}>
      <div className="panel-header">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
        <div className="mt-2 h-4 w-72 max-w-full animate-pulse rounded bg-slate-100" />
      </div>
      <div className="space-y-3 px-4 py-5 sm:px-6">
        <div className="h-10 animate-pulse rounded bg-slate-100" />
        <div className="h-10 animate-pulse rounded bg-slate-100" />
        <div className="h-10 w-2/3 animate-pulse rounded bg-slate-100" />
      </div>
    </section>
  );
}
