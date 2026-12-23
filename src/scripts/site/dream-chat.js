// Wizy, the dream chat (src/components/site/DreamChat.astro): open and close, the greeting, the talk with the members
// API (POST /dream). Every line of Wizy's comes as in a messenger: three dots first, for as long as its length would
// take to write, and a long answer in a few bubbles. A member is greeted by name; a guest is asked theirs. The talk is
// kept only in this page and sent along with each message, so Wizy remembers it.
import { keptCard } from "./account-card.js";
import { member } from "./member.js";

const root = document.querySelector("[data-dream-chat]");
if (root) {
  const d = root.dataset;
  const panel = root.querySelector(".dream-panel");
  const fab = root.querySelector(".dream-fab");
  const list = root.querySelector(".dream-list");
  const form = root.querySelector(".dream-form");
  const area = form.querySelector("textarea");
  const send = form.querySelector(".dream-send");
  const GUEST_MESSAGES = 100; // a day, in this browser
  const talk = []; // { role, text, kind }
  let busy = false;
  let round = 0; // one talk; the cross starts another

  const toEnd = () => { list.scrollTop = list.scrollHeight; };
  const bubble = (who, text, extra) => {
    const m = document.createElement("div");
    m.className = `dream-msg ${who}`;
    const b = document.createElement("div");
    b.className = "dream-bubble";
    b.textContent = text;
    m.append(b);
    if (extra) m.append(extra);
    list.append(m);
    toEnd();
    return m;
  };
  const dots = () => {
    const m = bubble("bot", "");
    m.setAttribute("aria-hidden", "true");
    m.firstChild.classList.add("typing");
    m.firstChild.innerHTML = "<i></i><i></i><i></i>";
    return m;
  };

  // What Wizy says goes through one line, so bubbles never overtake each other. `hurry` ends the waits (the visitor
  // wrote before the greeting was over).
  let line = Promise.resolve();
  let hurry = null;
  let hurried = false;
  const wait = (ms) => (hurried || ms <= 0 ? Promise.resolve() : new Promise((r) => {
    const t = setTimeout(r, ms);
    hurry = () => { clearTimeout(t); r(); };
  }));
  const writing = (text) => Math.min(3000, 900 + text.length * 16);
  /** Wizy's lines, one bubble each; `extra` stands under the last. `since`: when the dots (`shown`) already began. */
  const say = (lines, { extra, shown, since, kind } = {}, mine = round) => (line = line.then(async () => {
    for (const [i, text] of lines.entries()) {
      if (i) await wait(450);
      if (mine !== round) return;
      const typing = (i === 0 && shown) || dots();
      await wait(writing(text) - (i === 0 && since ? Date.now() - since : 0));
      typing.remove();
      if (mine !== round) return;
      bubble("bot", text, i === lines.length - 1 ? extra : undefined);
      talk.push({ role: "assistant", text, kind }); // the kind tells the API that a guest has been told about joining
    }
  }));

  const moreLink = () => { const a = document.createElement("a"); a.className = "dream-link"; a.href = d.moreHref; a.textContent = d.more; return a; };
  const joinBtn = () => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary dream-join";
    b.textContent = d.join;
    b.addEventListener("click", () => { shrink(); document.querySelector(".menu-profile")?.click(); });
    return b;
  };

  const greet = () => {
    if (!member.on) return say([d.guestHello, d.guestNote, d.askName]);
    const name = keptCard()?.firstName;
    return say([name ? d.helloName.replace("{name}", () => name) : d.hello, d.note, d.askDream]);
  };

  // A guest's messages of the day, counted in this browser.
  const today = () => new Date().toLocaleDateString("en-CA");
  const guestCount = () => {
    try { const k = JSON.parse(localStorage.getItem("wz-wizy")); return k?.day === today() ? k.n : 0; } catch { return 0; }
  };
  const countGuest = () => { try { localStorage.setItem("wz-wizy", JSON.stringify({ day: today(), n: guestCount() + 1 })); } catch {} };

  const hint = root.querySelector(".dream-hint");
  const hideHint = () => { hint.classList.remove("in"); setTimeout(() => { hint.hidden = true; }, 300); };
  hint.addEventListener("click", () => open());

  let greeted = false;
  const open = () => {
    hideHint();
    panel.hidden = false;
    fab.setAttribute("aria-expanded", "true");
    root.classList.add("open");
    if (!greeted) { greeted = true; greet(); }
    toEnd();
    // only with a mouse: on touch screens this brought the keyboard up before the visitor tapped the box
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) area.focus();
  };
  /** The window shrinks to its button; the talk stays and goes on. */
  const shrink = () => {
    hideHint();
    try { sessionStorage.setItem("wz-dream-invite", "1"); } catch {}
    panel.hidden = true;
    fab.setAttribute("aria-expanded", "false");
    root.classList.remove("open");
  };
  /** The talk ends: the next time Wizy greets anew. What is still on its way is dropped (`round`). */
  const end = () => {
    shrink();
    round++;
    hurry?.();
    line = Promise.resolve();
    hurried = busy = greeted = false;
    talk.length = 0;
    list.replaceChildren();
    area.value = "";
    ready();
  };
  fab.addEventListener("click", () => (panel.hidden ? open() : shrink()));
  root.querySelector("[data-min]").addEventListener("click", shrink);
  root.querySelector("[data-close]").addEventListener("click", end);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) shrink(); });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-dream-chat-open]")) { e.preventDefault(); open(); } });

  const ready = () => { send.disabled = busy || !area.value.trim(); };
  area.addEventListener("input", ready);
  area.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });

  // the dream pages invite the visitor once per visit
  let invited = false;
  try { invited = sessionStorage.getItem("wz-dream-invite") === "1"; } catch {}
  if (!invited && /\/dream-meanings(\/|$)/.test(location.pathname)) {
    setTimeout(() => {
      if (!panel.hidden) return;
      try { sessionStorage.setItem("wz-dream-invite", "1"); } catch {}
      if (matchMedia("(min-width: 641px)").matches) { open(); area.blur(); return; }
      hint.textContent = d.hint;
      hint.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => hint.classList.add("in")));
      setTimeout(hideHint, 9000);
    }, 3500);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = area.value.trim();
    if (!text || busy) return;
    busy = true;
    const mine = round;
    area.value = "";
    ready();
    try {
      // a greeting still being written is finished at once, then the visitor's message follows it
      hurried = true;
      hurry?.();
      await line;
      if (mine !== round) return;
      hurried = false;
      bubble("me", text);
      talk.push({ role: "user", text });

      if (!member.on && guestCount() >= GUEST_MESSAGES) { await say([d.guestLimit], { extra: joinBtn() }); return; }
      await wait(500);
      if (mine !== round) return;
      const shown = dots();
      const since = Date.now();
      let r = null, a = {};
      try {
        r = await fetch(`${d.api}/dream`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: talk.slice(-24), lang: d.lang }) });
        a = await r.json().catch(() => ({}));
      } catch { /* offline: told below */ }
      if (r?.ok && a.text && !member.on) countGuest();
      if (mine !== round) return;
      if (r?.ok && a.text) {
        const extra = a.kind === "join" ? joinBtn() : a.kind === "used" ? moreLink() : undefined;
        await say(a.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean), { shown, since, extra, kind: a.kind });
        if (a.kind === "reading" && mine === round) await say([d.done], { extra: moreLink() });
      } else if (a.error?.code === "DAILY_LIMIT") {
        await say([member.on ? d.limit : d.guestLimit], { shown, since, extra: member.on ? undefined : joinBtn() });
      } else {
        await say([d.error], { shown, since });
      }
    } finally {
      if (mine === round) { busy = false; ready(); }
    }
  });
}
