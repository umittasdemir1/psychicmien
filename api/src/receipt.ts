/**
 * The receipt in our own emails (order received, membership started or renewed). Whop's customer emails are to be off
 * (user's choice, 2026-12-25: one email, ours), so what its receipt said stands here: the amount, the tax in it, the
 * card, the day, the payment's number, the name on the card statement and who the seller is on paper (Whop is the
 * merchant of record), under the title "Payment details", not "Receipt" (user's choice). All of it is read from the payment at Whop, in the currency the buyer paid in.
 */
import type { Lang } from "./mails.ts";

type Amount = { amount?: string | number; currency?: string } | string | number | null | undefined;
export type PaidPayment = {
  id: string; currency?: string; total?: Amount; amount_charged?: Amount; paid_at?: string | null; statement_descriptor?: string | null;
  tax?: { presentment_amount?: Amount } | null; payment_instrument?: { display_name?: string | null } | null;
};
/** Rows of a label and a value (`code`: written left to right in every language), then lines under them. */
export type Receipt = { title: string; rows: { label: string; value: string; code?: boolean }[]; notes: string[] };

const W: Record<Lang, { title: string; paid: string; tax: string; method: string; date: string; number: string; statement: string; seller: string }> = {
  en: { title: "Payment details", paid: "Amount paid", tax: "Tax (included)", method: "Paid with", date: "Date", number: "Payment number", statement: "On your statement", seller: "Sold by Whop Inc. on behalf of {brand}." },
  es: { title: "Datos del pago", paid: "Importe pagado", tax: "Impuestos (incluidos)", method: "Pagado con", date: "Fecha", number: "Número de pago", statement: "En tu extracto", seller: "Vendido por Whop Inc. en nombre de {brand}." },
  tr: { title: "Ödeme bilgileri", paid: "Ödenen tutar", tax: "Vergi (dahil)", method: "Ödeme yöntemi", date: "Tarih", number: "Ödeme numarası", statement: "Ekstrende görünen ad", seller: "Satış, {brand} adına Whop Inc. tarafından yapılmıştır." },
  ar: { title: "تفاصيل الدفع", paid: "المبلغ المدفوع", tax: "الضريبة (مشمولة)", method: "طريقة الدفع", date: "التاريخ", number: "رقم الدفعة", statement: "الاسم في كشف حسابك", seller: "تم البيع بواسطة Whop Inc. نيابةً عن {brand}." },
  ru: { title: "Детали оплаты", paid: "Оплачено", tax: "Налог (включён)", method: "Способ оплаты", date: "Дата", number: "Номер платежа", statement: "В банковской выписке", seller: "Продавец: Whop Inc. от имени {brand}." },
};

const parts = (m: Amount) => {
  const n = Number(m != null && typeof m === "object" ? m.amount : m ?? NaN);
  return { n: Number.isFinite(n) ? n : null, currency: m != null && typeof m === "object" ? m.currency?.toLowerCase() : undefined };
};

/** Null when Whop's answer has no amount: a receipt without one says nothing. */
export function receiptOf(p: PaidPayment, lang: Lang, brand: string, money: (n: number, currency: string, lang: Lang) => string, tag: string): Receipt | null {
  const w = W[lang];
  const charged = parts(p.amount_charged), total = charged.n !== null ? charged : parts(p.total);
  if (total.n === null) return null;
  const currency = total.currency ?? p.currency?.toLowerCase() ?? "usd";
  const tax = parts(p.tax?.presentment_amount);
  const at = Date.parse(p.paid_at ?? "");
  const rows: Receipt["rows"] = [{ label: w.paid, value: money(total.n, currency, lang) }];
  if (tax.n && (tax.currency ?? currency) === currency) rows.push({ label: w.tax, value: money(tax.n, currency, lang) });
  if (p.payment_instrument?.display_name) rows.push({ label: w.method, value: p.payment_instrument.display_name, code: true });
  if (!Number.isNaN(at)) rows.push({ label: w.date, value: new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(at) });
  rows.push({ label: w.number, value: p.id.replace(/^pay_/, ""), code: true });
  if (p.statement_descriptor) rows.push({ label: w.statement, value: p.statement_descriptor, code: true });
  return { title: w.title, rows, notes: [w.seller.replace("{brand}", brand)] };
}
