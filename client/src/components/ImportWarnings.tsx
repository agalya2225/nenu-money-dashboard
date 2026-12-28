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
    <section className="panel panel-warning" aria-labelledby="warnings-heading">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-amber-100 px-4 py-4 sm:px-6">
        <div>
          <h2 id="warnings-heading" className="panel-title">
            Import warnings
          </h2>
          <p className="panel-copy">
            Unusual rows from the bank CSV and credit-card file. Nothing was silently discarded.
          </p>
        </div>
        <p className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-950">
          {warnings.length} recorded
        </p>
      </header>

      {loading ? (
        <p className="px-4 py-8 text-sm text-slate-500 sm:px-6" role="status">
          Loading import warnings…
        </p>
      ) : warnings.length === 0 ? (
        <div className="p-4 sm:p-6">
          <StatusBanner tone="empty" title="No import warnings" />
        </div>
      ) : (
        <>
          <p className="border-b border-amber-100 px-4 py-3 text-sm text-amber-950 sm:px-6">
            <span className="font-medium">{repaired}</span> imported with a correction
            <span className="mx-1.5 text-amber-200">·</span>
            <span className="font-medium">{skipped}</span> not imported as a transaction
          </p>
          <ul className="divide-y divide-slate-100">
            {warnings.map((warning, index) => (
              <li
                key={`${warning.reasonCode}-${warning.location}-${index}`}
                className={`border-l-4 px-4 py-5 sm:px-6 ${
                  warning.imported ? "border-l-amber-400 bg-amber-50/40" : "border-l-slate-400 bg-slate-50/50"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
                    {warning.type}
                  </span>
                  {warning.imported ? (
                    <span className="rounded-md bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-950">
                      Imported with a correction
                    </span>
                  ) : (
                    <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-800">
                      Not imported as a transaction
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm text-slate-500">
                  {warning.sourceFile}
                  <span className="mx-1.5 text-slate-300">·</span>
                  {warning.location}
                </p>
                {warning.description ? (
                  <p className="mt-1 font-medium text-slate-900">{warning.description}</p>
                ) : null}

                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {warning.originalLabel}
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-slate-900">{warning.originalValue}</dd>
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {warning.appliedLabel}
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-slate-900">{warning.appliedValue}</dd>
                  </div>
                </dl>

                <p className="mt-3 text-sm leading-6 text-slate-600">{warning.explanation}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
