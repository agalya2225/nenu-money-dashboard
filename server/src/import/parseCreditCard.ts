import { absPaise } from "../money.ts";
import { classifyCardKind } from "./classifyKind.ts";
import { cardSourceId } from "./sourceId.ts";
import {
  DEFAULT_CATEGORY,
  type ImportIssueDraft,
  type ParseResult,
  type ParsedTransaction,
} from "./types.ts";

type CardRecord = {
  id?: unknown;
  posted_at?: unknown;
  merchant?: unknown;
  amount_minor?: unknown;
  type?: unknown;
  label?: unknown;
};

function istDateFromPostedAt(postedAt: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(postedAt);
  return match ? match[1] : null;
}

export function parseCreditCardJson(jsonText: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Credit card file is not valid JSON");
  }

  if (!parsed || typeof parsed !== "object" || !("transactions" in parsed)) {
    throw new Error("Credit card JSON is missing a transactions array");
  }

  const list = (parsed as { transactions: unknown }).transactions;
  if (!Array.isArray(list)) {
    throw new Error("Credit card JSON transactions must be an array");
  }

  const transactions: ParsedTransaction[] = [];
  const issues: ImportIssueDraft[] = [];
  const seen = new Set<string>();

  list.forEach((item, index) => {
    const raw = item as CardRecord;
    const position = index + 1;

    if (!raw || typeof raw !== "object") {
      issues.push({
        source: "card",
        sourceId: null,
        reason: "invalid_record",
        detail: `Card item ${position}: not an object. Row was not stored as a transaction.`,
        raw,
      });
      return;
    }

    const id = typeof raw.id === "string" ? raw.id : "";
    const postedAt = typeof raw.posted_at === "string" ? raw.posted_at : "";
    const merchant = typeof raw.merchant === "string" ? raw.merchant : "";
    const type = typeof raw.type === "string" ? raw.type : "";
    const amountMinorRaw = raw.amount_minor;

    if (!id) {
      issues.push({
        source: "card",
        sourceId: null,
        reason: "invalid_record",
        detail: `Card item ${position}: missing id. Row was not stored as a transaction.`,
        raw,
      });
      return;
    }

    const sourceId = cardSourceId(id);
    if (seen.has(sourceId)) {
      issues.push({
        source: "card",
        sourceId,
        reason: "duplicate",
        detail: `Card item ${position}: duplicate id '${id}'. Kept the first occurrence.`,
        raw: { ...raw, item: position },
      });
      return;
    }
    seen.add(sourceId);

    const postedOn = istDateFromPostedAt(postedAt);
    if (!postedOn) {
      issues.push({
        source: "card",
        sourceId,
        reason: "invalid_date",
        detail: `Card item ${position} (${id}): posted_at '${postedAt}' has no YYYY-MM-DD prefix. Row was not stored as a transaction.`,
        raw,
      });
      return;
    }

    if (typeof amountMinorRaw !== "number" || !Number.isInteger(amountMinorRaw)) {
      issues.push({
        source: "card",
        sourceId,
        reason: "unparseable_amount",
        detail: `Card item ${position} (${id}): amount_minor is not an integer. Row was not stored as a transaction.`,
        raw,
      });
      return;
    }

    const amountMinor = absPaise(amountMinorRaw);
    const direction = amountMinorRaw < 0 ? "in" : "out";
    const warnings: string[] = [];

    const knownTypes = new Set(["charge", "refund", "payment", "fee"]);
    if (!knownTypes.has(type)) {
      warnings.push(`Unknown card type '${type}'; stored as expense`);
      issues.push({
        source: "card",
        sourceId,
        reason: "unknown_card_type",
        detail: `Card item ${position} (${id}): type '${type}' is not charge/refund/payment/fee. Stored as expense.`,
        raw,
      });
    }

    transactions.push({
      source: "card",
      sourceId,
      accountId: "card",
      postedOn,
      postedAt,
      description: merchant,
      counterparty: merchant || null,
      amountMinor,
      direction,
      kind: classifyCardKind(type),
      category: DEFAULT_CATEGORY,
      categorySource: "rule",
      importWarning: warnings.length > 0 ? warnings.join(" ") : null,
      raw,
    });
  });

  return { transactions, issues };
}
