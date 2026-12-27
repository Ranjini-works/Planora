/** Money is stored and summed as integer minor units (e.g. paise). Floats are only used to format for display. */

export function currencyFractionDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * Parses a user-entered decimal string into minor units without floating-point maths.
 * Accepts "1,234.50", "1234.5", "₹ 99". Returns null for invalid or negative input.
 */
export function parseMoneyToMinor(input: string, currency = "INR"): number | null {
  const digits = currencyFractionDigits(currency);
  const cleaned = input.replace(/[^\d.-]/g, "");
  if (!cleaned || cleaned.startsWith("-")) return null;
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return null;
  const whole = match[1];
  const fraction = (match[2] ?? "").slice(0, digits).padEnd(digits, "0");
  // Reject more fractional digits than the currency supports (would otherwise silently truncate).
  if ((match[2] ?? "").length > digits && /[1-9]/.test((match[2] ?? "").slice(digits))) return null;
  const minor = Number(whole) * 10 ** digits + (digits ? Number(fraction) : 0);
  if (!Number.isSafeInteger(minor)) return null;
  return minor;
}

export function minorToDecimalString(minor: number, currency = "INR"): string {
  const digits = currencyFractionDigits(currency);
  const negative = minor < 0;
  const abs = Math.abs(Math.trunc(minor));
  if (digits === 0) return `${negative ? "-" : ""}${abs}`;
  const base = 10 ** digits;
  const whole = Math.floor(abs / base);
  const frac = String(abs % base).padStart(digits, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

export function formatMoney(minor: number, currency = "INR", opts: { compact?: boolean } = {}): string {
  const digits = currencyFractionDigits(currency);
  const value = minor / 10 ** digits;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", {
      style: "currency",
      currency,
      notation: opts.compact ? "compact" : "standard",
      maximumFractionDigits: opts.compact ? 1 : digits,
      minimumFractionDigits: opts.compact ? 0 : value % 1 === 0 ? 0 : digits,
    }).format(value);
  } catch {
    return `${currency} ${minorToDecimalString(minor, currency)}`;
  }
}
