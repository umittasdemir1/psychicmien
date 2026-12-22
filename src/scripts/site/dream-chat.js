// The dream reader (src/components/site/DreamChat.astro): open and close, the greeting, one dream sent and its reading.
// A member gets one reading a day (the API says when it is used); after it the box closes for the day in this page.
// A guest's dream is not sent: the window says the readings are for members and offers the account window.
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
  let busy = false;
  let done = false;

  const bubble = (who, text, extra) => {
    const m = document.createElement("div");
    m.className = `dream-msg ${who}`;
    const b = document.createElement("div");
    b.className = "dream-bubble";
    b.textContent = text;
    m.append(b);
    if (extra) m.append(extra);
    list.append(m);
    list.scrollTop = list.scrollHeight;
    return m;
  };
  const link = (text, href) => { const a = document.createElement("a"); a.className = "dream-link"; a.href = href; a.textContent = text; return a; };
  const joinBtn = () => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-primary dream-join";
    b.textContent = d.join;
    b.addEventListener("click", () => { close(); document.querySelector(".menu-profile")?.click(); });
    return b;
  };
  const finish = (text) => {
    done = true;
    bubble("bot", text, link(d.more, d.moreHref));
    area.value = "";
    area.disabled = true;
    send.disabled = true;
  };

  const hint = root.querySelector(".dream-hint");
  const hideHint = () => { hint.classList.remove("in"); setTimeout(() => { hint.hidden = true; }, 300); };
  hint.addEventListener("click", () => open());

  const open = () => {
    hideHint();
    panel.hidden = false;
    fab.setAttribute("aria-expanded", "true");
    root.classList.add("open");
    if (!list.children.length) bubble("bot", d.hello);
    if (!done) area.focus();
  };
  const close = () => {
    hideHint();
    try { sessionStorage.setItem("wz-dream-invite", "1"); } catch {}
    panel.hidden = true;
    fab.setAttribute("aria-expanded", "false");
    root.classList.remove("open");
  };
  fab.addEventListener("click", () => (panel.hidden ? open() : close()));
  root.querySelector(".dream-x").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) close(); });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-dream-chat-open]")) { e.preventDefault(); open(); } });

  area.addEventListener("input", () => { send.disabled = busy || done || !area.value.trim(); });
  area.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });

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
    const dream = area.value.trim();
    if (!dream || busy || done) return;
    bubble("me", dream);
    area.value = "";
    send.disabled = true;
    if (!member.on) { bubble("bot", d.guest, joinBtn()); return; }
    if (dream.length < 20) { bubble("bot", d.short); return; }
    busy = true;
    const typing = bubble("bot", "");
    typing.querySelector(".dream-bubble").classList.add("typing");
    typing.querySelector(".dream-bubble").innerHTML = "<i></i><i></i><i></i>";
    try {
      const r = await fetch(`${d.api}/dream`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: dream, lang: d.lang }) });
      const a = await r.json().catch(() => ({}));
      typing.remove();
      const code = a.error?.code;
      if (r.ok && a.text) { bubble("bot", a.text); finish(d.done); }
      else if (code === "DAILY_LIMIT") finish(d.daily);
      else if (code === "SIGNED_OUT") bubble("bot", d.guest, joinBtn());
      else if (code === "TOO_SHORT") bubble("bot", d.short);
      else bubble("bot", d.error);
    } catch {
      typing.remove();
      bubble("bot", d.error);
    } finally {
      busy = false;
    }
  });
}
