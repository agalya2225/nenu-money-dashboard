import type { Direction, Kind } from "./types.ts";

/**
 * Kind is the cash-flow role of a row (income / expense / transfer / refund / fee).
 * It is not category-of-spend (Groceries, Rent, …). Those rules come later.
 *
 * Approved rules:
 * - Income: salary, bonus, interest only
 * - Card bill payments, own-account transfers, SIP, ATM, Payzip: transfer
 * - Failed UPI reversals and merchant credits: refund
 * - Everything else outbound: expense
 * - Other inbound (friends/family): transfer, not income
 */
export function classifyBankKind(description: string, direction: Direction): Kind {
  const text = description.toUpperCase();

  if (text.includes("BILLPAY") && text.includes("CREDIT CARD")) {
    return "transfer";
  }
  if (text.includes("TRF TO OWN A/C") || text.includes("TRF FROM OWN A/C")) {
    return "transfer";
  }
  if (text.includes("MUTUAL FUND")) {
    return "transfer";
  }
  if (text.includes("ATM WDL")) {
    return "transfer";
  }
  if (text.includes("PAYZIP WALLET")) {
    return "transfer";
  }
  if (text.startsWith("REV-UPI") || text.includes("PAYMENT FAILED")) {
    return "refund";
  }

  if (direction === "in") {
    if (text.includes("SALARY") || text.includes("ANNUAL BONUS") || text.includes("INTEREST CREDIT")) {
      return "income";
    }
    if (text.includes("BOOK HOUSE")) {
      return "refund";
    }
    return "transfer";
  }

  return "expense";
}

export function classifyCardKind(type: string): Kind {
  switch (type) {
    case "charge":
      return "expense";
    case "refund":
      return "refund";
    case "payment":
      return "transfer";
    case "fee":
      return "fee";
    default:
      return "expense";
  }
}
