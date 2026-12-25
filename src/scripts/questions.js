// What a quantity of one reading gives (user's choice, 2026-12-24): each one is 3 questions more and as much more
// reading (the panel writes it so: its src/lib/readings/wizy.ts). Used by the reading's form and the cart.
// The questions are asked one by one in numbered boxes (2026-12-25, #28) and travel as one text, "1. …\n2. …".

/** Most of one reading in one order. */
export const MAX_QUANTITY = 3;
export const questionsFor = (qty) => 3 * qty;
/** The room for them: at most 2048 characters, 4 of Whop's metadata pairs (src/scripts/checkout.js). */
export const roomFor = (qty) => 1024 + 512 * (qty - 1);

/** What a reading that asks nothing sends as its questions, so its writer knows (src/lib/forms.ts: questions "off"). */
export const BLIND = "Blind";

/** The questions as one text: numbered when there are more than one. */
export function joinQuestions(list) {
  const full = list.map((q) => q.trim()).filter(Boolean);
  return full.length > 1 ? full.map((q, i) => `${i + 1}. ${q}`).join("\n") : full[0] ?? "";
}

/** The text back into its questions: a line opens a new one only with the next number in turn. */
export function splitQuestions(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) {
    const next = `${out.length + 1}. `;
    if (line.startsWith(next) && (out.length || !text.indexOf(next))) out.push(line.slice(next.length));
    else if (out.length) out[out.length - 1] += `\n${line}`;
    else out.push(line);
  }
  return out.length ? out : [""];
}
