/**
 * Fixed-precision money handling based on Etsy's Money schema:
 * { amount: int64, divisor: int64, currency_code: string } — all fields optional in the schema.
 * Never use floating point for sums. Never add different currencies together.
 */

export interface RawMoney {
  amount?: number | null;
  divisor?: number | null;
  currency_code?: string | null;
}

export interface Money {
  /** Integer minor-unit amount as given by Etsy, scaled by `divisor`. */
  amount: bigint;
  divisor: bigint;
  currency: string;
}

/** Returns null when the field is missing or malformed — distinct from an explicit zero. */
export function parseMoney(raw: RawMoney | null | undefined): Money | null {
  if (!raw) return null;
  const { amount, divisor, currency_code } = raw;
  if (typeof amount !== "number" || !Number.isInteger(amount)) return null;
  if (typeof divisor !== "number" || !Number.isInteger(divisor) || divisor <= 0) return null;
  if (typeof currency_code !== "string" || !/^[A-Z]{3}$/.test(currency_code)) return null;
  return { amount: BigInt(amount), divisor: BigInt(divisor), currency: currency_code };
}

function lcm(a: bigint, b: bigint): bigint {
  const gcd = (x: bigint, y: bigint): bigint => (y === 0n ? x : gcd(y, x % y));
  return (a / gcd(a, b)) * b;
}

/** Sum amounts grouped by currency. Each currency gets its own total; mixed divisors are normalized exactly. */
export function sumByCurrency(values: (Money | null)[]): Money[] {
  const groups = new Map<string, Money>();
  for (const v of values) {
    if (!v) continue;
    const cur = groups.get(v.currency);
    if (!cur) {
      groups.set(v.currency, { ...v });
      continue;
    }
    const d = lcm(cur.divisor, v.divisor);
    groups.set(v.currency, {
      currency: v.currency,
      divisor: d,
      amount: cur.amount * (d / cur.divisor) + v.amount * (d / v.divisor),
    });
  }
  return [...groups.values()];
}

/** Exact decimal string, e.g. 12345/100 -> "123.45". Works for any power-of-ten divisor; otherwise falls back to a fraction. */
export function toDecimalString(m: Money): string {
  const digits = m.divisor.toString().length - 1;
  const isPow10 = m.divisor === 10n ** BigInt(digits);
  if (!isPow10) return `${m.amount}/${m.divisor}`;
  const neg = m.amount < 0n;
  const abs = neg ? -m.amount : m.amount;
  const whole = abs / m.divisor;
  const frac = (abs % m.divisor).toString().padStart(digits, "0");
  return `${neg ? "-" : ""}${whole}${digits > 0 ? "." + frac : ""}`;
}

/**
 * Screen format (owner rule 2026-11-27): kuruş/cents only when they are not zero — 12,50 USD stays 12,50 USD
 * (never rounded to 13), 13,00 USD shows as 13 USD, 10.455,62 TRY stays as is. Fixed point, no floats; a divisor
 * finer than 1/100 is rounded half away from zero to two decimals.
 */
export function formatMoneyShort(m: Money | null, locale = "tr-TR"): string {
  if (!m) return "—";
  if (m.divisor <= 0n) return formatMoney(m, locale);
  const neg = m.amount < 0n;
  const abs = neg ? -m.amount : m.amount;
  const cents = (abs * 200n + m.divisor) / (m.divisor * 2n);
  const whole = cents / 100n;
  const frac = cents % 100n;
  const sep = new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === "decimal")?.value ?? ",";
  const num = `${new Intl.NumberFormat(locale).format(whole)}${frac ? sep + frac.toString().padStart(2, "0") : ""}`;
  return `${neg && cents > 0n ? "-" : ""}${num} ${m.currency}`;
}

/** Same rule for an already-converted float amount (FX, chart and table aggregates): 12,5 → "12,50", 13 → "13". */
export function formatAmount(v: number, locale = "tr-TR"): string {
  const cents = Math.round(Math.abs(v) * 100);
  const digits = cents % 100 === 0 ? 0 : 2;
  const s = new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
  return v < 0 && cents > 0 ? `-${s}` : s;
}

/** Owner-facing exact format in Turkish locale. Uses the exact decimal string, not float arithmetic. */
export function formatMoney(m: Money | null, locale = "tr-TR"): string {
  if (!m) return "—";
  const dec = toDecimalString(m);
  if (dec.includes("/")) return `${dec} ${m.currency}`;
  const [whole = "0", frac = ""] = dec.replace("-", "").split(".");
  const neg = dec.startsWith("-");
  const group = new Intl.NumberFormat(locale).format(BigInt(whole));
  const sep = new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === "decimal")?.value ?? ",";
  const num = `${neg ? "-" : ""}${group}${frac ? sep + frac : ""}`;
  return `${num} ${m.currency}`;
}
