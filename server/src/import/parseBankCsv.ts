import { rupeesStringToPaise } from "../money.ts";
import { classifyBankKind } from "./classifyKind.ts";
import { bankSourceId } from "./sourceId.ts";
import {
  DEFAULT_CATEGORY,
  type Direction,
  type ImportIssueDraft,
  type ParseResult,
  type ParsedTransaction,
} from "./types.ts";

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isLeap(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeap(year) ? 29 : 28;
  }
  return [0, 31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month] ?? 0;
}

/** Parse DD/MM/YYYY to YYYY-MM-DD. Returns null for impossible dates such as 31/02/2026. */
export function parseBankDate(raw: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function extractCounterparty(description: string): string | null {
  if (description.startsWith("POS ")) {
    return description.replace(/^POS \S+\s+/, "").trim() || null;
  }
  if (description.startsWith("UPI/DR/") || description.startsWith("UPI/CR/")) {
    return description.split("/")[3] ?? null;
  }
  if (description.startsWith("REV-UPI/")) {
    return description.split("/")[2] ?? null;
  }
  if (description.startsWith("UPI-")) {
    return description.split("-")[1] ?? null;
  }
  return description;
}

export function parseBankCsv(csvText: string): ParseResult {
  const text = csvText.replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((line) => line.length > 0);
  if (lines.length === 0) {
    throw new Error("Bank CSV is empty");
  }

  const header = parseCsvLine(lines[0]).map((h) => h.trim());
  const expected = ["Txn Date", "Value Date", "Description", "Ref No", "Debit", "Credit", "Balance"];
  if (expected.some((name, i) => header[i] !== name)) {
    throw new Error(`Unexpected bank CSV header: ${header.join(",")}`);
  }

  const transactions: ParsedTransaction[] = [];
  const issues: ImportIssueDraft[] = [];
  const seen = new Set<string>();
  let previousBalance: number | null = null;

  for (let i = 1; i < lines.length; i++) {
    const lineNumber = i + 1;
    const cols = parseCsvLine(lines[i]);
    const raw = {
      line: lineNumber,
      txnDate: cols[0] ?? "",
      valueDate: cols[1] ?? "",
      description: cols[2] ?? "",
      refNo: cols[3] ?? "",
      debit: cols[4] ?? "",
      credit: cols[5] ?? "",
      balance: cols[6] ?? "",
    };

    if (raw.description.trim().toUpperCase() === "TOTAL") {
      issues.push({
        source: "bank",
        sourceId: null,
        reason: "summary_row",
        detail: `CSV line ${lineNumber}: statement TOTAL footer, not a transaction`,
        raw,
      });
      continue;
    }

    const sourceId = bankSourceId(raw);
    if (seen.has(sourceId)) {
      issues.push({
        source: "bank",
        sourceId,
        reason: "duplicate",
        detail: `CSV line ${lineNumber}: exact duplicate of an earlier bank row (same date, description, ref, debit, credit). Kept the first row.`,
        raw,
      });
      continue;
    }
    seen.add(sourceId);

    const warnings: string[] = [];
    const txnIso = parseBankDate(raw.txnDate);
    const valueIso = parseBankDate(raw.valueDate);
    let postedOn = txnIso;

    if (!txnIso && valueIso) {
      postedOn = valueIso;
      warnings.push(
        `Invalid txn date '${raw.txnDate}'; used value date ${valueIso}`,
      );
      issues.push({
        source: "bank",
        sourceId,
        reason: "invalid_date",
        detail: `CSV line ${lineNumber}: txn date '${raw.txnDate}' is not a real calendar day. Stored posted_on=${valueIso} from the value date.`,
        raw,
      });
    }

    if (!postedOn) {
      issues.push({
        source: "bank",
        sourceId,
        reason: "invalid_date",
        detail: `CSV line ${lineNumber}: neither txn date nor value date could be parsed. Row was not stored as a transaction.`,
        raw,
      });
      continue;
    }

    const debitPaise = rupeesStringToPaise(raw.debit);
    const creditPaise = rupeesStringToPaise(raw.credit);
    const balancePaise = rupeesStringToPaise(raw.balance);

    let amountMinor: number | null = null;
    let direction: Direction | null = null;

    if (debitPaise != null && creditPaise == null) {
      amountMinor = debitPaise;
      direction = "out";
    } else if (creditPaise != null && debitPaise == null) {
      amountMinor = creditPaise;
      direction = "in";
    } else if (
      debitPaise == null &&
      creditPaise == null &&
      previousBalance != null &&
      balancePaise != null
    ) {
      const delta = previousBalance - balancePaise;
      if (delta > 0) {
        amountMinor = delta;
        direction = "out";
      } else if (delta < 0) {
        amountMinor = -delta;
        direction = "in";
      }
      if (amountMinor != null && direction) {
        warnings.push(
          `Amount was '${raw.debit || raw.credit || "(empty)"}'; inferred ${amountMinor} paise from running balance`,
        );
        issues.push({
          source: "bank",
          sourceId,
          reason: "inferred_amount",
          detail: `CSV line ${lineNumber}: debit/credit missing or '${raw.debit}'. Inferred ${amountMinor} paise (${direction}) from balance change.`,
          raw: { ...raw, inferredPaise: amountMinor, inferredDirection: direction },
        });
      }
    }

    if (amountMinor == null || direction == null || amountMinor < 0) {
      issues.push({
        source: "bank",
        sourceId,
        reason: "unparseable_amount",
        detail: `CSV line ${lineNumber}: could not parse or infer an amount. Row was not stored as a transaction.`,
        raw,
      });
      continue;
    }

    transactions.push({
      source: "bank",
      sourceId,
      accountId: "bank",
      postedOn,
      postedAt: null,
      description: raw.description,
      counterparty: extractCounterparty(raw.description),
      amountMinor,
      direction,
      kind: classifyBankKind(raw.description, direction),
      category: DEFAULT_CATEGORY,
      categorySource: "rule",
      importWarning: warnings.length > 0 ? warnings.join(" ") : null,
      raw,
    });

    if (balancePaise != null) {
      previousBalance = balancePaise;
    }
  }

  return { transactions, issues };
}
