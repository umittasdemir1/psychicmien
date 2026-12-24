// What a quantity of one reading gives (user's choice, 2026-12-24): each one is 3 questions more and as much more
// reading (the panel writes it so: its src/lib/readings/wizy.ts). Used by the reading's form and the cart.

/** Most of one reading in one order. */
export const MAX_QUANTITY = 3;
export const questionsFor = (qty) => 3 * qty;
/** The room for them: at most 2048 characters, 4 of Whop's metadata pairs (src/scripts/checkout.js). */
export const roomFor = (qty) => 1024 + 512 * (qty - 1);
