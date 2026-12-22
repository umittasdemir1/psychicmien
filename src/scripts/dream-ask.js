// The dream box (src/components/guides/DreamAsk.astro): a member's dream goes to the members API (POST /dream) and its
// short reading shows under the box, with the way to Mien's dream reading; once a day, no follow-up. A guest is told
// the readings are for members and offered the account window (the menu's account card opens it).
import { member } from "./site/member.js";

for (const box of document.querySelectorAll("[data-dream-ask]")) {
  const form = box.querySelector("form");
  const area = form.querySelector("textarea");
  const btn = form.querySelector("button[type=submit]");
  const out = box.querySelector(".dream-ask-out");
  const text = out.querySelector(".dream-ask-text");
  const join = out.querySelector(".dream-ask-join");
  const more = out.querySelector(".dream-ask-more");
  const d = box.dataset;

  const show = (msg, { guest = false, done = false } = {}) => {
    text.textContent = msg;
    join.hidden = !guest;
    more.hidden = !done;
    out.hidden = false;
    out.classList.remove("in");
    void out.offsetWidth;
    out.classList.add("in");
  };

  join.querySelector("button").addEventListener("click", () => document.querySelector(".menu-profile")?.click());

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!member.on) { show(d.guest, { guest: true }); return; }
    const dream = area.value.trim();
    if (dream.length < 20) { show(d.short); return; }
    btn.disabled = true;
    box.classList.add("busy");
    show(d.busy);
    try {
      const r = await fetch(`${d.api}/dream`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: dream, lang: d.lang }) });
      const a = await r.json().catch(() => ({}));
      if (r.ok && a.text) { show(a.text, { done: true }); area.readOnly = true; return; }
      const code = a.error?.code;
      if (code === "SIGNED_OUT") show(d.guest, { guest: true });
      else if (code === "DAILY_LIMIT") { show(d.daily, { done: true }); area.readOnly = true; return; }
      else if (code === "TOO_SHORT") show(d.short);
      else show(d.error);
    } catch {
      show(d.error);
    } finally {
      box.classList.remove("busy");
      btn.disabled = area.readOnly;
    }
  });
}
