// The footer's newsletter form, for people without an account (members choose in their account): it asks the members
// API for a confirmation email (api/src/news.ts) and says so. Shown only when scripts run and nobody is signed in.
const form = document.querySelector("[data-news]");
if (form && !/(?:^|;\s*)wz_in=1/.test(document.cookie)) {
  form.hidden = false;
  const msg = form.querySelector(".footer-news-msg");
  const button = form.querySelector("button");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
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
    msg.textContent = ok ? msg.dataset.sent : msg.dataset.error;
    msg.classList.add("on");
    if (ok) form.email.value = "";
    button.disabled = false;
  });
}
