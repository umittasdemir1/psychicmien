// The footer's newsletter form, for people without an account: it asks the members API for a confirmation email
// (api/src/news.ts) and says so. A member has the same choice as a switch in the account (contact preferences), on the
// same list, so the form is hidden while somebody is signed in. This browser remembers the answer, so nobody is asked
// again for what they did: once the email is on its way the words "open the email" stand in place of the box for a day,
// then nothing for as long as the address waits for its confirmation (30 days); once confirmed, or switched on in the
// account, the form is gone. Unsubscribing, by the link or the switch, brings it back.
const KEY = "wz-news", DAY = 86_400_000;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch {} };

// The confirm and unsubscribe links land on the newsletter page (?s=on|off|bad).
if (/\/newsletter\/?$/.test(location.pathname)) {
  const s = new URLSearchParams(location.search).get("s");
  if (s === "on") keep({ on: true });
  else if (s === "off" || s === "bad") keep(null);
}

const form = document.querySelector("[data-news]");
if (form) {
  const row = form.querySelector(".footer-news-row");
  const msg = form.querySelector(".footer-news-msg");
  const button = form.querySelector("button");
  const say = (text) => { msg.textContent = text; msg.classList.toggle("on", !!text); };
  const draw = (member) => {
    const { on, sent } = read();
    const age = sent ? Date.now() - sent : Infinity;
    form.hidden = member || !!on || (age > DAY && age < 30 * DAY);
    row.hidden = age <= DAY;
    say(row.hidden ? msg.dataset.sent : "");
  };
  draw(/(?:^|;\s*)wz_in=1/.test(document.cookie));
  // Who is signed in, or a change of the member's switch (src/scripts/account/state.js).
  document.addEventListener("wizy:news", ({ detail: user }) => {
    if (user?.news) keep({ on: true });
    else if (user && read().on) keep(null);
    draw(!!user);
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (row.hidden) return;
    button.disabled = true;
    let ok = false;
    try {
      const r = await fetch(`${form.dataset.api}/news/subscribe`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.email.value, website: form.website.value, lang: form.dataset.lang }),
      });
      ok = r.ok;
    } catch { /* offline: the message says to try again */ }
    button.disabled = false;
    if (!ok) return say(msg.dataset.error);
    form.email.value = "";
    keep({ sent: Date.now() });
    draw(false);
  });
}
