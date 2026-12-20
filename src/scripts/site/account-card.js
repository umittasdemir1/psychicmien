// The menu's account cards (phones' sheet, wide screens' panel): the avatar, @username or "Sign in", a second line.
// A signed-in member's card is drawn at once on every page from the "wz_me" cookie, before the API answers: it holds
// only what the card shows (id for the photo's address, username, name, avatar), and goes at sign-out or when the
// session has ended ("wz_in" gone). account/state.js keeps it up to date.

const kit = document.getElementById("account-kit");
const API = kit?.dataset.api ?? "";
const CARD = "wz_me";
const cards = [...document.querySelectorAll(".menu-profile")];
// the signed-out words, as the page was built
for (const card of cards) {
  card.dataset.out1 = card.querySelector(".mp-text b").textContent;
  card.dataset.out2 = card.querySelector(".mp-text small").textContent;
}

/** The member's picture: a ready-made one (public/images/avatars), their photo (kept by the API), or the default. */
export function avatarSrc(u) {
  const a = u?.avatar || "";
  if (a.startsWith("preset:")) return `/images/avatars/${a.slice(7)}.svg`;
  if (a.startsWith("photo:")) return `${API}/avatar/${u.id}?v=${a.slice(6)}`;
  return "/images/avatar.png";
}
export const fullName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(" ");

/** Draws the cards for a member, or signed out (null). */
export function drawCards(u) {
  for (const card of cards) {
    card.querySelector(".mp-avatar").src = avatarSrc(u);
    card.querySelector(".mp-text b").textContent = u ? (u.username ? `@${u.username}` : u.email || "") : card.dataset.out1;
    card.querySelector(".mp-text small").textContent = u ? fullName(u) || u.email || "" : card.dataset.out2;
    card.querySelector(".mp-text").translate = !u;
  }
}

/** Keeps what the card shows for the next page (null: forgets it). */
export function rememberCard(u) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  const value = u ? encodeURIComponent(JSON.stringify({ id: u.id, username: u.username, firstName: u.firstName, lastName: u.lastName, avatar: u.avatar, email: u.username ? undefined : u.email })) : "";
  document.cookie = `${CARD}=${value}; Path=/; Max-Age=${u ? 30 * 24 * 3600 : 0}; SameSite=Lax${secure}`;
}

/** The card kept by the last page, or null. */
export function keptCard() {
  const raw = document.cookie.split(/;\s*/).find((c) => c.startsWith(`${CARD}=`))?.slice(CARD.length + 1);
  try { return raw ? JSON.parse(decodeURIComponent(raw)) : null; } catch { return null; }
}
