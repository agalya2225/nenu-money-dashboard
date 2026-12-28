import type { ImportWarning } from "../api.ts";
import { StatusBanner } from "./StatusBanner.tsx";

type Props = {
  warnings: ImportWarning[];
  loading?: boolean;
};

export function ImportWarnings({ warnings, loading = false }: Props) {
  const repaired = warnings.filter((warning) => warning.imported).length;
  const skipped = warnings.length - repaired;

  return (
    <section id="warnings" className="panel panel-warning" aria-labelledby="warnings-heading">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-amber-400/20 px-4 py-4 sm:px-6">
        <div>
          <h2 id="warnings-heading" className="panel-title">
            Import warnings
          </h2>
          <p className="panel-copy">
            Unusual rows from the bank CSV and credit-card file. Nothing was silently discarded.
          </p>
        </div>
        <p className="chip bg-amber-400/15 px-3 py-1 text-sm font-medium text-amber-100">
          {warnings.length} recorded
        </p>
      </header>

      {loading ? (
        <p className="px-4 py-8 text-sm text-[var(--muted)] sm:px-6" role="status">
          Loading import warnings…
        </p>
      ) : warnings.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner tone="empty" title="No import warnings" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 border-b border-amber-400/20 px-4 py-4 sm:grid-cols-2 sm:px-6">
            <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-50">
              <span className="block text-[11px] font-semibold tracking-[0.08em] uppercase">
                Imported with a correction
              </span>
              <span className="mt-1 block text-lg font-semibold tabular-nums">{repaired}</span>
            </p>
            <p className="rounded-xl border border-[var(--line)] bg-[#0c1220] px-4 py-3 text-sm text-[#d5deee]">
              <span className="block text-[11px] font-semibold tracking-[0.08em] text-[var(--muted)] uppercase">
                Not imported
              </span>
              <span className="mt-1 block text-lg font-semibold tabular-nums">{skipped}</span>
            </p>
          </div>
          <ul className="divide-y divide-[var(--line)]">
            {warnings.map((warning, index) => (
              <li
                key={`${warning.reasonCode}-${warning.location}-${index}`}
                className={`border-l-4 px-4 py-5 sm:px-6 ${
                  warning.imported
                    ? "border-l-amber-400 bg-amber-400/10"
                    : "border-l-slate-500 bg-white/5"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip bg-white/10 text-white uppercase">{warning.type}</span>
                  {warning.imported ? (
                    <span className="chip bg-amber-400/20 text-amber-100">
                      Imported with a correction
                    </span>
                  ) : (
                    <span className="chip bg-white/10 text-[#d5deee]">
                      Not imported as a transaction
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm text-[var(--muted)]">
                  {warning.sourceFile}
                  <span className="mx-1.5 text-white/20">·</span>
                  {warning.location}
                </p>
                {warning.description ? (
                  <p className="mt-1 font-medium text-white">{warning.description}</p>
                ) : null}

                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div className="rounded-lg bg-[#0c1220] px-3 py-2 ring-1 ring-[var(--line)]">
                    <dt className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                      {warning.originalLabel}
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[#d5deee]">{warning.originalValue}</dd>
                  </div>
                  <div className="rounded-lg bg-[#0c1220] px-3 py-2 ring-1 ring-[var(--line)]">
                    <dt className="text-xs font-medium tracking-wide text-[var(--muted)] uppercase">
                      {warning.appliedLabel}
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[#d5deee]">{warning.appliedValue}</dd>
                  </div>
                </dl>

                <p className="mt-3 text-sm leading-6 text-[#b7c2d6]">{warning.explanation}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
