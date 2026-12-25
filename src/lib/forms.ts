/**
 * What a reading asks the client (PLAN #28): one of the ready forms (src/data/shop/forms.json, from D1 `forms`), with
 * what the panel changed for this reading (Listing.form: WizyClub mode → Ürünler → "Müşteriye sorulacaklar"). Words are
 * looked for in this order: the reading's own in the language, its own in English (until the sync job has translated them),
 * the form's, the general form's.
 */
import formsFile from "../data/shop/forms.json";
import type { Locale } from "../i18n/locales";
import type { Listing } from "./shop";

export type FieldState = "req" | "opt" | "off";
/** The questions: numbered boxes (3 a unit), the same but may be left empty ("Blind" is sent), one box, or none ("Blind"
 * is sent). */
export type Ask = "list" | "opt" | "text" | "off";
type Words = { l?: string; h?: string; item?: string; add?: string; qty?: string };
type Texts = Partial<Record<string, Words>>;
type States = { birth: FieldState; country: FieldState; second: FieldState; questions: Ask };
/** On a reading: its form, and only what differs from it. */
export interface ListingForm { kind: string; fields?: Partial<States>; texts?: Partial<Record<Locale, Texts>> }

const forms = (formsFile as { forms: Record<string, { fields: States; texts: Record<Locale, Texts> }> }).forms;

export function formOf(listing: Listing, lang: Locale) {
  const own = listing.form;
  const kind = forms[own?.kind ?? "general"] ?? forms.general!;
  const fields: States = { ...kind.fields, ...own?.fields };
  const word = (field: string, key: keyof Words) =>
    [own?.texts?.[lang], own?.texts?.en, kind.texts[lang], forms.general!.texts[lang]].map((t) => t?.[field]?.[key]).find(Boolean);
  return { fields, word };
}
