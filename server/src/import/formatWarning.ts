import { formatPaiseAsRupees } from "../money.ts";

export type ImportWarningView = {
  type: string;
  reasonCode: string;
  sourceFile: string;
  location: string;
  description: string | null;
  originalLabel: string;
  originalValue: string;
  appliedLabel: string;
  appliedValue: string;
  explanation: string;
  imported: boolean;
};

type IssueInput = {
  source: string;
  reason: string;
  detail: string;
  raw_json?: string | null;
  raw?: unknown;
};

type RawShape = {
  line?: unknown;
  item?: unknown;
  txnDate?: unknown;
  valueDate?: unknown;
  description?: unknown;
  debit?: unknown;
  credit?: unknown;
  merchant?: unknown;
  amount_minor?: unknown;
  id?: unknown;
  inferredPaise?: unknown;
};

function asRecord(raw: unknown): RawShape {
  if (raw && typeof raw === "object") {
    return raw as RawShape;
  }
  return {};
}

function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function parseRaw(issue: IssueInput): RawShape {
  if (issue.raw !== undefined) {
    return asRecord(issue.raw);
  }
  if (!issue.raw_json) {
    return {};
  }
  try {
    return asRecord(JSON.parse(issue.raw_json));
  } catch {
    return {};
  }
}

function sourceFile(source: string): string {
  return source === "card" ? "credit-card.json" : "bank-account.csv";
}

function locationOf(source: string, raw: RawShape, detail: string): string {
  if (typeof raw.line === "number") {
    return `CSV line ${raw.line}`;
  }
  if (typeof raw.item === "number") {
    return `Card item ${raw.item}`;
  }
  const csv = /CSV line (\d+)/i.exec(detail);
  if (csv) {
    return `CSV line ${csv[1]}`;
  }
  const item = /Card item (\d+)/i.exec(detail);
  if (item) {
    return `Card item ${item[1]}`;
  }
  return source === "card" ? "Credit card file" : "Bank CSV file";
}

function inferredPaiseFrom(raw: RawShape, detail: string): number | null {
  if (typeof raw.inferredPaise === "number" && Number.isInteger(raw.inferredPaise)) {
    return raw.inferredPaise;
  }
  const match = /Inferred (\d+) paise/i.exec(detail);
  return match ? Number(match[1]) : null;
}

export function formatImportWarning(issue: IssueInput): ImportWarningView {
  const raw = parseRaw(issue);
  const description =
    text(raw.description) ?? text(raw.merchant) ?? null;
  const base = {
    reasonCode: issue.reason,
    sourceFile: sourceFile(issue.source),
    location: locationOf(issue.source, raw, issue.detail),
    description,
  };

  if (issue.reason === "invalid_date") {
    const original = text(raw.txnDate) ?? "Unknown";
    const applied = text(raw.valueDate);
    const imported = Boolean(applied) && !/was not stored/i.test(issue.detail);
    return {
      ...base,
      type: "Invalid date",
      originalLabel: "Original date",
      originalValue: original,
      appliedLabel: "Applied date",
      appliedValue: applied ?? "Not imported",
      explanation: imported
        ? "Invalid calendar date; value date was used."
        : "Invalid calendar date; the row was not imported as a transaction.",
      imported,
    };
  }

  if (issue.reason === "inferred_amount") {
    const original = text(raw.debit) || text(raw.credit) || "(empty)";
    const paise = inferredPaiseFrom(raw, issue.detail);
    return {
      ...base,
      type: "Inferred amount",
      originalLabel: "Original amount",
      originalValue: original,
      appliedLabel: "Applied amount",
      appliedValue: paise == null ? "Inferred from balance" : formatPaiseAsRupees(paise),
      explanation:
        "The amount was missing or unreadable. It was inferred from the change in running balance.",
      imported: true,
    };
  }

  if (issue.reason === "duplicate") {
    const original =
      description ??
      text(raw.id) ??
      "Duplicate row";
    return {
      ...base,
      type: "Duplicate row",
      originalLabel: "Original row",
      originalValue: original,
      appliedLabel: "Imported as a transaction",
      appliedValue: "No",
      explanation:
        "This row is an exact duplicate of an earlier row. The first copy was kept; this copy was not imported as a transaction.",
      imported: false,
    };
  }

  if (issue.reason === "summary_row") {
    return {
      ...base,
      type: "Summary row",
      originalLabel: "Original row",
      originalValue: description ?? "TOTAL",
      appliedLabel: "Imported as a transaction",
      appliedValue: "No",
      explanation:
        "This is the statement TOTAL footer, not a transaction. It was not imported.",
      imported: false,
    };
  }

  const imported = !/was not stored/i.test(issue.detail);
  return {
    ...base,
    type: issue.reason.replaceAll("_", " "),
    originalLabel: "Original value",
    originalValue: description ?? "See detail",
    appliedLabel: "What the importer did",
    appliedValue: imported ? "Imported with a note" : "Not imported",
    explanation: issue.detail,
    imported,
  };
}
