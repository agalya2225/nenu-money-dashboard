/** Display only. amountMinor is integer paise. */
export function formatPaise(amountMinor: number): string {
  const negative = amountMinor < 0;
  const abs = negative ? -amountMinor : amountMinor;
  const whole = Math.trunc(abs / 100);
  const fraction = abs % 100;
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}₹${grouped}.${String(fraction).padStart(2, "0")}`;
}

export function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthIndex = Number(month) - 1;
  if (!year || monthIndex < 0 || monthIndex > 11 || !day) {
    return iso;
  }
  return `${Number(day)} ${months[monthIndex]} ${year}`;
}

export function formatYearMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthIndex = Number(month) - 1;
  if (!year || monthIndex < 0 || monthIndex > 11) {
    return yearMonth;
  }
  return `${months[monthIndex]} ${year}`;
}
