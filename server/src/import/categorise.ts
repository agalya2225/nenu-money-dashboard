import { CATEGORIES, type Category } from "./categories.ts";
import type { ParsedTransaction } from "./types.ts";

/**
 * Category is "what was this for". Kind remains the cash-flow role from Phase C.
 *
 * Order of rules:
 * 1. kind=transfer → Investments (SIP / mutual fund) or Transfers. Never an expense bucket.
 * 2. kind=income → Salary for salary/bonus; Other for interest. Inbound P2P is not income.
 * 3. kind=fee → Fees & Charges.
 * 4. kind=refund → copy the matched purchase category in applyCategories, else Other.
 * 5. Credit-card issuer label, when it maps onto our list.
 * 6. Description / counterparty keywords (covers bank UPI with no issuer label).
 * 7. Other.
 */

export type CategoryAssignment = {
  category: Category;
  categorySource: "rule" | "card_label";
};

const CARD_LABEL_MAP: Record<string, Category> = {
  FOOD_AND_DRINK: "Food & Dining",
  GROCERY: "Groceries",
  TRANSPORT: "Transport",
  SHOPPING: "Shopping",
  HEALTH: "Healthcare",
  ENTERTAINMENT: "Entertainment",
  EDUCATION: "Education",
  FUEL: "Transport",
};

const KEYWORD_RULES: Array<{ category: Category; needles: string[] }> = [
  { category: "Groceries", needles: ["FRESH MART", "DAILY BASKET"] },
  {
    category: "Food & Dining",
    needles: ["TEA POINT", "GREEN BOWL", "BREW ROOM", "BREWROOM", "PIZZA CORNER", "SPICE GARDEN"],
  },
  { category: "Transport", needles: ["QUICKCAB", "METRO RAIL", "FUEL STATION"] },
  {
    category: "Shopping",
    needles: ["HOMEKART", "STYLE STREET", "GADGET WORLD", "BOOK HOUSE", "PETAL FLORIST"],
  },
  { category: "Healthcare", needles: ["PHARMACY", "CARE CLINIC"] },
  { category: "Entertainment", needles: ["STREAMFLIX", "TUNEBOX", "CINEPLEX", "CLOUDBOX"] },
  { category: "Education", needles: ["LEARNHUB"] },
  { category: "Personal Care", needles: ["FITZONE", "GYM"] },
  {
    category: "Bills & Utilities",
    needles: [
      "FIBERNET",
      "CITY POWER",
      "AQUA WATER",
      "TALKMOBILE",
      "LANDLORD",
      "RENT",
      "INSURANCE",
    ],
  },
  { category: "Fees & Charges", needles: ["SMS ALERT"] },
];

export function normalizeParty(value: string): string {
  return value
    .toUpperCase()
    .replace(/TEAPOINT/g, "TEA POINT")
    .replace(/DAILYBASKET/g, "DAILY BASKET")
    .replace(/FRESHMART STORE \d+/g, "FRESH MART")
    .replace(/FRESHMART/g, "FRESH MART")
    .replace(/QUICKCAB RIDES/g, "QUICKCAB")
    .replace(/PHARMACYPLUS/g, "PHARMACY PLUS")
    .replace(/BREWROOM/g, "BREW ROOM")
    .replace(/HOMEKART ONLINE\s*\*?\d*/g, "HOMEKART")
    .replace(/\s+/g, " ")
    .trim();
}

function haystack(tx: ParsedTransaction): string {
  return normalizeParty([tx.description, tx.counterparty].filter(Boolean).join(" "));
}

function issuerLabel(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const label = (raw as { label?: unknown }).label;
  return typeof label === "string" ? label : null;
}

/**
 * Kind is cash-flow. Category is "what was this for".
 * Transfers never become expense categories here: SIP is Investments,
 * everything else with kind=transfer is Transfers.
 */
export function categoriseOne(tx: ParsedTransaction): CategoryAssignment {
  const text = haystack(tx);

  if (tx.kind === "transfer") {
    if (text.includes("MUTUAL FUND") || text.includes("SIP")) {
      return { category: "Investments", categorySource: "rule" };
    }
    return { category: "Transfers", categorySource: "rule" };
  }

  if (tx.kind === "income") {
    if (text.includes("SALARY") || text.includes("ANNUAL BONUS")) {
      return { category: "Salary", categorySource: "rule" };
    }
    return { category: "Other", categorySource: "rule" };
  }

  if (tx.kind === "fee") {
    return { category: "Fees & Charges", categorySource: "rule" };
  }

  if (tx.kind === "refund") {
    return { category: "Other", categorySource: "rule" };
  }

  // TRAVEL / OTHER / null are not in CARD_LABEL_MAP. The assignment list has
  // no Travel bucket, so airlines and hotels fall through to keywords, then Other.
  const label = issuerLabel(tx.raw);
  if (label && CARD_LABEL_MAP[label]) {
    return { category: CARD_LABEL_MAP[label], categorySource: "card_label" };
  }

  for (const rule of KEYWORD_RULES) {
    if (rule.needles.some((needle) => text.includes(needle))) {
      return { category: rule.category, categorySource: "rule" };
    }
  }

  return { category: "Other", categorySource: "rule" };
}

function partyKey(tx: ParsedTransaction): string {
  return normalizeParty(tx.counterparty || tx.description);
}

function sameMerchant(a: ParsedTransaction, b: ParsedTransaction): boolean {
  const left = partyKey(a);
  const right = partyKey(b);
  if (!left || !right) {
    return false;
  }
  return left === right || left.includes(right) || right.includes(left);
}

function findOriginalPurchase(
  refund: ParsedTransaction,
  purchases: ParsedTransaction[],
): ParsedTransaction | undefined {
  const matches = purchases.filter(
    (purchase) =>
      purchase.kind === "expense" &&
      purchase.amountMinor === refund.amountMinor &&
      purchase.postedOn <= refund.postedOn &&
      sameMerchant(purchase, refund),
  );
  matches.sort((a, b) => (a.postedOn < b.postedOn ? 1 : a.postedOn > b.postedOn ? -1 : 0));
  return matches[0];
}

/** Assigns categories in place. Refunds copy the matched purchase category when amounts line up. */
export function applyCategories(rows: ParsedTransaction[]): void {
  const purchases = rows.filter((row) => row.kind !== "refund");
  for (const row of purchases) {
    const assigned = categoriseOne(row);
    row.category = assigned.category;
    row.categorySource = assigned.categorySource;
  }

  for (const row of rows) {
    if (row.kind !== "refund") {
      continue;
    }
    const original = findOriginalPurchase(row, purchases);
    if (original) {
      row.category = original.category;
      row.categorySource = original.categorySource;
    } else {
      row.category = "Other";
      row.categorySource = "rule";
    }
  }
}

export function categoryList(): Category[] {
  return [...CATEGORIES];
}
