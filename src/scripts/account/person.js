// The person check before a code is sent or a password is tried (Cloudflare Turnstile), as in solimbic's: a small card
// of our own with a ring, a tick once passed; Cloudflare's box shows only when it wants a tap. A pass is good for a day
// (the API's "human" cookie); the browser remembers until when, so it does not ask again before.
import { api } from "./api.js";
import { h, icon } from "./ui.js";
import { LANG, t, TURNSTILE_KEY } from "./words.js";

const UNTIL = "wizy.human.until";
const humanUntil = () => { try { return Number(localStorage.getItem(UNTIL)) || 0; } catch { return 0; } };
let gate = null;

const loadTurnstile = () => new Promise((resolve) => {
  if (window.turnstile) return resolve(window.turnstile);
  const s = h("script", { src: "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", async: true });
  s.onload = () => resolve(window.turnstile || null);
  s.onerror = () => resolve(null); // blocked (an ad blocker): the card says so
  document.head.append(s);
});

/** Opens the card; settles true once the API has the pass, false when it could not be done. */
function checkPerson() {
  return (gate ??= new Promise(async (done) => {
    const box = h("div", { class: "person-box" });
    const note = h("p", { class: "person-note", "aria-live": "polite" }, t("person.busy"));
    const reload = h("button", { type: "button", class: "ta-submit person-reload", onclick: () => location.reload() }, t("person.reload"));
    const card = h("div", { class: "person-card is-busy" },
      h("img", { class: "person-logo logo-on-light", src: "/images/logo-light.svg", alt: "", width: "120", height: "30" }),
      h("img", { class: "person-logo logo-on-dark", src: "/images/logo-dark.svg", alt: "", width: "120", height: "30" }),
      h("div", { class: "person-mark", "aria-hidden": "true" }, icon("check")), note, h("div", { class: "person-well" }, box), reload);
    const state = (s, words) => { card.className = `person-card is-${s}`; if (words) note.textContent = words; };
    const dialog = h("dialog", { class: "person-gate", "aria-label": t("person.title") }, card);
    dialog.addEventListener("cancel", (e) => e.preventDefault()); // Esc does not skip it
    document.body.append(dialog);
    dialog.showModal();
    const close = (ok) => {
      dialog.classList.add("closing");
      setTimeout(() => { dialog.close(); dialog.remove(); gate = null; done(ok); }, 220);
    };
    const failed = () => state("error", t("person.failed"));
    const ts = await loadTurnstile();
    if (!ts) { state("error", t("person.blocked")); return; }
    ts.render(box, {
      sitekey: TURNSTILE_KEY, appearance: "interaction-only", size: "flexible", language: LANG,
      theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
      "before-interactive-callback": () => state("ask", t("person.ask")),
      "after-interactive-callback": () => state("busy", t("person.busy")),
      callback: async (token) => {
        state("busy", t("person.busy"));
        try {
          await api("human", { token });
          try { localStorage.setItem(UNTIL, String(Date.now() + 23 * 3600 * 1000)); } catch { /* private window */ }
          state("done", t("person.thanks"));
          setTimeout(() => close(true), 400); // a moment to see the tick
        } catch { failed(); }
      },
      "error-callback": () => { failed(); return true; },
      "expired-callback": () => ts.reset(box),
    });
  }));
}

/**
 * Runs a request that needs the check. Without a key nothing is asked (the API then asks nothing either). Without a
 * fresh pass the card opens first; if the API still says no (the pass ran out), once more.
 */
export async function asPerson(go) {
  if (!TURNSTILE_KEY) return go();
  if (humanUntil() < Date.now() && !(await checkPerson())) throw Object.assign(new Error(""), { code: "HUMAN_CHECK" });
  try { return await go(); }
  catch (e) {
    if (e.code !== "HUMAN_CHECK") throw e;
    try { localStorage.removeItem(UNTIL); } catch { /* private window */ }
    if (!(await checkPerson())) throw e;
    return go();
  }
}
