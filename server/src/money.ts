/**
 * All money in this app is integer paise (1 rupee = 100 paise).
 * Never multiply a parsed float by 100 — 1.10 * 100 is not always 110 in IEEE math.
 */

export function rupeesStringToPaise(input: string): number | null {
  const trimmed = input.trim();
  if (trimmed === "" || trimmed === "--") {
    return null;
  }

  const withoutCommas = trimmed.replace(/,/g, "");
  const negative = withoutCommas.startsWith("-");
  const unsigned = negative ? withoutCommas.slice(1) : withoutCommas;

  if (!/^\d+(\.\d{1,2})?$/.test(unsigned)) {
    return null;
  }

  const [whole, fraction = ""] = unsigned.split(".");
  const paise = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  return negative ? -paise : paise;
}

export function absPaise(amountMinor: number): number {
  return amountMinor < 0 ? -amountMinor : amountMinor;
}

/** Display helper only. Uses integer division, not rupees as a float. */
export function formatPaiseAsRupees(paise: number): string {
  const negative = paise < 0;
  const abs = negative ? -paise : paise;
  const whole = Math.trunc(abs / 100);
  const fraction = abs % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}₹${grouped}.${String(fraction).padStart(2, "0")}`;
}
