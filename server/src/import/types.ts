export type Direction = "in" | "out";
export type Kind = "income" | "expense" | "transfer" | "refund" | "fee";
export type Source = "bank" | "card";

export type ParsedTransaction = {
  source: Source;
  sourceId: string;
  accountId: Source;
  postedOn: string;
  postedAt: string | null;
  description: string;
  counterparty: string | null;
  amountMinor: number;
  direction: Direction;
  kind: Kind;
  category: string;
  categorySource: "rule" | "card_label" | "user";
  importWarning: string | null;
  raw: unknown;
};

export type ImportIssueDraft = {
  source: Source;
  sourceId: string | null;
  reason: string;
  detail: string;
  raw: unknown;
};

export type ParseResult = {
  transactions: ParsedTransaction[];
  issues: ImportIssueDraft[];
};

export const DEFAULT_CATEGORY = "Other";
