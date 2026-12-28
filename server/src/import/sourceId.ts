import { createHash } from "node:crypto";

export function bankSourceId(parts: {
  txnDate: string;
  valueDate: string;
  description: string;
  refNo: string;
  debit: string;
  credit: string;
}): string {
  const fingerprint = [
    parts.txnDate,
    parts.valueDate,
    parts.description,
    parts.refNo,
    parts.debit,
    parts.credit,
  ].join("|");
  const hash = createHash("sha256").update(fingerprint).digest("hex");
  return `bank:${hash}`;
}

export function cardSourceId(id: string): string {
  return `card:${id}`;
}
