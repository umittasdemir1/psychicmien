// The partner programme's form (src/pages/[lang]/partners.astro): a Whop username in, the visitor's own link out. The name is
// kept (site/own-partner.js), so a partner finds the link ready here and the share button adds it.
import { memberReady } from "./site/member.js";
import { keepPartner, ownPartner } from "./site/own-partner.js";

const form = document.querySelector("[data-partner-form]");
const ready = document.querySelector("[data-partner-ready]");
const msg = document.getElementById("partner-msg");
const send = form.querySelector("button");
const link = ready.querySelector(".partner-link");
const copy = ready.querySelector("[data-copied]");

const say = (text) => {
  msg.textContent = text;
  msg.hidden = !text;
};
function show(name) {
  const end = `?a=${encodeURIComponent(name)}`;
  link.textContent = form.dataset.home + end;
  ready.querySelector(".partner-end").textContent = end;
  form.hidden = true;
  ready.hidden = false;
}

memberReady.then(() => {
  const name = ownPartner();
  if (name && !form.elements.whop.value) show(name);
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  say("");
  send.disabled = true;
  try {
    // with the cookies: a member's name goes into the account
    const r = await fetch(`${form.dataset.api}/partners/join`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ whop: form.elements.whop.value }) });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.name) return say({ NO_SUCH_USER: form.dataset.noUser, BAD_USERNAME: form.dataset.badName }[j?.error?.code] ?? form.dataset.error);
    keepPartner(j.name, !!j.user);
    show(j.name);
    ready.focus();
  } catch {
    say(form.dataset.error);
  } finally {
    send.disabled = false;
  }
});

ready.querySelector("[data-partner-other]").addEventListener("click", () => {
  ready.hidden = true;
  form.hidden = false;
  form.elements.whop.focus();
});

const word = copy.textContent;
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(link.textContent);
    copy.textContent = copy.dataset.copied;
    setTimeout(() => { copy.textContent = word; }, 2000);
  } catch {
    getSelection().selectAllChildren(link); // the browser refused: the link stands selected, to copy by hand
  }
});
