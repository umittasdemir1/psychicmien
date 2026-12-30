// Signing up and in, in solimbic's screens, passwordless first (docs/plan/uyelik.md 0.2):
//   authDialog    "Sign in" / "Create account" as tabs: Google, or the email (and, to sign in, a password if the member
//                 added one). The email alone sends a 6-digit code.
//   codeDialog    the code: signs in, or (new address) proves it is theirs.
//   detailsDialog the last step of a new account: name, date of birth (18+, required), country, language.
//   forgotDialog / resetDialog   a code, then a new password; also "Add a password" for members without one.
// The API keeps the step in between (a cookie), so a reload or the way back from Google carries on where it was.
import { menu } from "../site/dom.js";
import { api, friendly } from "./api.js";
import { asPerson } from "./person.js";
import { countryPicker, datePicker, langPicker } from "./pickers.js";
import { showMe, state } from "./state.js";
import { alertSlot, codeBoxes, emailInput, emailOk, field, h, modal, passwordField, passwordOk, resendLink, setErr, toast } from "./ui.js";
import { API, LANG, LEGAL, LOCALE, PROVIDERS, t } from "./words.js";

/** Opened from the menu (it stays open under the window): back shows the menu again. */
const backToMenu = () => (menu.open ? (d) => d.close() : null);

/** "Continue with Google", and the others switched on, back to this very page afterwards. */
function providerRow(news) {
  const via = (p) => {
    location.href = `${API}/auth/${p}?${new URLSearchParams({ back: location.pathname + location.search, news: news?.checked ? "1" : "0", lang: LANG })}`;
  };
  return h("div", { class: "oauth-row" }, ...PROVIDERS.map(([p, name, src]) =>
    h("button", { type: "button", class: "oauth-btn", "aria-label": t("withProvider", { p: name }), title: t("withProvider", { p: name }), onclick: () => via(p) },
      h("img", { class: "brand-mark", src, alt: "", width: "28", height: "28" }))));
}

/** Sign in / Create account. Both forms are built at once in one place, so switching tabs moves nothing. */
export function authDialog(tab = "login", { email = "", notice = "" } = {}) {
  const { dialog, title, body } = modal("", "auth-title", { sticky: true, back: backToMenu() });
  const tabs = {}, panes = {}, mails = {};
  const show = (k) => {
    for (const key of ["login", "signup"]) {
      tabs[key].setAttribute("aria-selected", String(key === k));
      panes[key].classList.toggle("on", key === k);
      panes[key].inert = key !== k;
    }
    const other = k === "login" ? "signup" : "login";
    if (mails[other].value && !mails[k].value) mails[k].value = mails[other].value;
  };
  for (const key of ["login", "signup"]) tabs[key] = h("button", { type: "button", role: "tab", class: "auth-tab", onclick: () => show(key) }, t(key === "login" ? "signIn" : "createAccount"));
  title.replaceWith(h("div", { class: "auth-tabs", role: "tablist", id: "auth-title" }, tabs.login, tabs.signup));

  for (const kind of ["login", "signup"]) {
    const mail = (mails[kind] = emailInput(email));
    const pw = kind === "login" ? passwordField("current-password", t("passwordIfAny")) : null;
    const news = kind === "signup" ? h("input", { type: "checkbox", name: "news" }) : null;
    const err = alertSlot(kind === tab ? notice : "");
    const go = h("button", { type: "submit", class: "ta-submit wide" }, t("continue"));
    const forgot = pw ? h("button", { type: "button", class: "ta-link plain", onclick: () => { forgotDialog(mail.value.trim()); } }, t("forgot")) : null;
    const form = h("form", { class: "ta-form auth-pane", novalidate: true },
      providerRow(news),
      h("p", { class: "ta-or" }, t("orEmail")),
      field(t("email"), mail),
      pw ? field(t("password"), pw.el, forgot) : null,
      h("p", { class: "ta-why" }, t(kind === "login" ? "loginWhy" : "signupWhy")),
      news ? h("label", { class: "ta-check" }, news, h("span", { class: "news-text" }, t("newsText"))) : null,
      err, h("div", { class: "auth-push" }), go);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setErr(err, "");
      const address = mail.value.trim();
      if (!emailOk(address)) { setErr(err, t("err.BAD_EMAIL")); mail.focus(); return; }
      go.disabled = true;
      try {
        if (pw?.input.value) {
          const r = await asPerson(() => api("auth/login", { email: address, password: pw.input.value, lang: LANG }));
          if (r.user) { showMe(r.user); dialog.close(); toast(t("signedIn")); }
          else { codeDialog("login", r.email); }
        } else {
          const r = await asPerson(() => api("auth/start", { email: address, news: !!news?.checked, lang: LANG }));
          codeDialog(r.kind, r.email);
        }
      } catch (e2) {
        if (e2.code === "BAD_LOGIN" && e2.info?.left) {
          const left = e2.info.left;
          setErr(err, left === 1 ? t("wrongLast") : t("wrongLeft", { n: left }), { note: t("lockNote") });
        } else if (e2.code === "LOCKED") setErr(err, t("locked", { n: e2.info?.minutes || 60 }), { note: t("lockedNote") });
        else setErr(err, friendly(e2));
      } finally { go.disabled = false; }
    });
    panes[kind] = form;
  }
  body.append(h("div", { class: "auth-panes" }, panes.login, panes.signup));
  show(tab);
}

/** The code from the email: the last step of signing in, or proof that a new address is theirs. */
export function codeDialog(kind, email) {
  const login = kind === "login";
  const { dialog, body } = modal(t(login ? "codeTitleLogin" : "codeTitleSignup"), "code-title", { sticky: true });
  const err = alertSlot();
  const go = h("button", { type: "submit", class: "ta-submit wide" }, t(login ? "signIn" : "continue"));
  const submit = async () => {
    const v = code.input.value;
    if (v.length !== 6) { setErr(err, t("typeCode")); code.input.focus(); return; }
    setErr(err, "");
    go.disabled = true;
    try {
      const r = await api("auth/verify", { code: v });
      if (r.user) { dialog.close(); showMe(r.user); toast(t("signedIn")); }
      // the name Facebook or Microsoft gave stays
      else { state.pending = { ...(state.pending?.email === email ? state.pending : {}), kind: "signup", email, via: "email" }; detailsDialog(); }
    } catch (e) {
      setErr(err, friendly(e));
      code.clear();
      if (e.code === "NO_STEP") { authDialog(login ? "login" : "signup", { notice: friendly(e) }); }
    } finally { go.disabled = false; }
  };
  const code = codeBoxes(() => !go.disabled && submit());
  const again = resendLink(dialog, async () => {
    setErr(err, "");
    try { await asPerson(() => api("auth/resend", {})); code.clear(); return true; }
    catch (e) { setErr(err, friendly(e)); return e.code === "CODE_WAIT"; }
  });
  const back = h("button", { type: "button", class: "ta-link", onclick: () => { authDialog(login ? "login" : "signup"); } }, t(login ? "backToSignIn" : "otherEmail"));
  const form = h("form", { class: "ta-form", novalidate: true },
    h("p", { class: "ta-lead" }, t(login ? "codeLeadLogin" : "codeLeadSignup", { email })),
    code.el,
    h("p", { class: "ta-why" }, t("codeWhy")),
    err, go, h("div", { class: "ta-links" }, back, again));
  form.addEventListener("submit", (e) => { e.preventDefault(); submit(); });
  body.append(form);
  setTimeout(() => code.input.focus(), 50);
}

/** "I accept the terms of service and the privacy policy." with the two pages linked (new tab), and its box. */
function termsCheck() {
  const input = h("input", { type: "checkbox", name: "terms", required: true });
  const words = t("termsAccept").split(/(\{(?:terms|privacy)\})/).filter(Boolean).map((part) => {
    const page = part.match(/^\{(terms|privacy)\}$/)?.[1];
    return page ? h("a", { href: LEGAL.pages[page].url, target: "_blank", rel: "noopener" }, LEGAL.pages[page].name.toLocaleLowerCase(LOCALE)) : part;
  });
  return { input, el: h("label", { class: "ta-check" }, input, h("span", { class: "news-text terms-text" }, ...words)) };
}

/**
 * A member with no acceptance on record (accounts made before 2026-12-20) is asked once: accept, or sign out.
 * The acceptance is kept as proof (api/src/agreements.ts).
 */
export function termsDialog() {
  if (document.getElementById("terms-title")) return;
  const { dialog, body, close } = modal(t("termsTitle"), "terms-title", { sticky: true });
  close.remove(); // only Accept or Sign out lead on
  dialog.addEventListener("cancel", (e) => e.preventDefault());
  const check = termsCheck();
  const err = alertSlot();
  const go = h("button", { type: "submit", class: "ta-submit wide" }, t("acceptTerms"));
  const out = h("button", { type: "button", class: "ta-link" }, t("signOut"));
  out.addEventListener("click", async () => {
    out.disabled = true;
    try { await api("auth/logout", {}); showMe(null); dialog.close(); } catch (e) { out.disabled = false; setErr(err, friendly(e)); }
  });
  const form = h("form", { class: "ta-form", novalidate: true },
    h("p", { class: "ta-lead" }, t("termsLead")), check.el, err, go, h("div", { class: "ta-links" }, out));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setErr(err, "");
    if (!check.input.checked) { setErr(err, t("err.NO_TERMS")); check.input.focus(); return; }
    go.disabled = true;
    try {
      await api("account/terms", { version: LEGAL.signup });
      if (state.me) state.me.terms = true;
      dialog.close();
    } catch (e2) { setErr(err, friendly(e2)); } finally { go.disabled = false; }
  });
  body.append(form);
}

/** The last step of a new account: a few details. The date of birth is required: WizyClub is for people 18 and older. */
export function detailsDialog() {
  const p = state.pending || {};
  const { dialog, body } = modal(t("almostDone"), "details-title", { sticky: true });
  const fn = h("input", { name: "given-name", autocomplete: "given-name", value: p.firstName || "" });
  const ln = h("input", { name: "family-name", autocomplete: "family-name", value: p.lastName || "" });
  const bd = datePicker("");
  const country = countryPicker("");
  const lang = langPicker(LANG);
  const news = h("input", { type: "checkbox", name: "news", checked: !!p.news });
  const terms = termsCheck();
  const err = alertSlot();
  const save = h("button", { type: "submit", class: "ta-submit wide" }, t("createAccount"));
  const form = h("form", { class: "ta-form", novalidate: true },
    h("p", { class: "ta-lead" }, t(p.via === "google" ? "detailsLeadGoogle" : "detailsLead", { email: p.email || "" })),
    h("div", { class: "ta-two" }, field(t("firstName"), fn), field(t("lastName"), ln)),
    h("div", { class: "ta-field" }, h("span", { class: "ta-label" }, h("span", {}, t("birthDate"))), bd.el),
    h("p", { class: "ta-why" }, t("birthWhy")),
    h("div", { class: "ta-field" }, h("span", { class: "ta-label" }, h("span", {}, t("country"))), country.el),
    h("div", { class: "ta-field" }, h("span", { class: "ta-label" }, h("span", {}, t("contactLang"))), lang.el),
    h("p", { class: "ta-why" }, t("contactLangNote")),
    p.via === "google" ? h("label", { class: "ta-check" }, news, h("span", { class: "news-text" }, t("newsText"))) : null,
    terms.el,
    err, save);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setErr(err, "");
    if (!fn.value.trim() || !ln.value.trim()) { setErr(err, t("typeName")); (fn.value.trim() ? ln : fn).focus(); return; }
    if (!bd.value) { setErr(err, t("err.NO_BIRTH_DATE")); return; }
    if (!terms.input.checked) { setErr(err, t("err.NO_TERMS")); terms.input.focus(); return; }
    save.disabled = true;
    try {
      const r = await api("auth/finish", {
        firstName: fn.value, lastName: ln.value, birthDate: bd.value, country: country.value, lang: LANG, contactLang: lang.value, terms: LEGAL.signup,
        ...(p.via === "google" ? { news: news.checked } : {}),
      });
      showMe(r.user);
      dialog.close();
      toast(t("accountReady"));
    } catch (e2) {
      setErr(err, friendly(e2));
      if (e2.code === "NO_STEP" || e2.code === "EMAIL_TAKEN") { authDialog(e2.code === "EMAIL_TAKEN" ? "login" : "signup", { notice: friendly(e2) }); }
    } finally { save.disabled = false; }
  });
  body.append(form);
  if (!fn.value) setTimeout(() => fn.focus(), 50);
}

/** Forgot password: the email, then a code and a new password. */
export function forgotDialog(email = "") {
  const { dialog, body } = modal(t("resetTitle"), "forgot-title", { sticky: true });
  const mail = emailInput(email);
  const err = alertSlot();
  const go = h("button", { type: "submit", class: "ta-submit wide" }, t("sendCode"));
  const form = h("form", { class: "ta-form", novalidate: true },
    h("p", { class: "ta-lead" }, t("forgotLead")),
    field(t("email"), mail), err, go,
    h("div", { class: "ta-links" }, h("button", { type: "button", class: "ta-link", onclick: () => { authDialog("login", { email: mail.value.trim() }); } }, t("backToSignIn"))));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setErr(err, "");
    const v = mail.value.trim();
    if (!emailOk(v)) { setErr(err, t("err.BAD_EMAIL")); return; }
    go.disabled = true;
    try { await asPerson(() => api("auth/reset/code", { email: v })); resetDialog(v); }
    catch (e2) { if (e2.code === "CODE_WAIT") { resetDialog(v); } else setErr(err, friendly(e2)); }
    finally { go.disabled = false; }
  });
  body.append(form);
}

/**
 * The code and the new password. `known`: the member is signed in (Edit profile's "Change / Add a password"), so the
 * words say plainly where the code went. Every other browser of the account is signed out; this one stays signed in.
 */
export function resetDialog(email, { known = false, adding = false, onCancel = null, ask = false } = {}) {
  // from Edit profile (`onCancel`): the account steps' size, a back mark and Cancel, both back to the profile
  const { dialog, body } = modal(t(adding ? "addPasswordTitle" : "newPasswordTitle"), "reset-title",
    { sticky: true, ...(onCancel ? { size: "acct", back: onCancel } : {}) });
  const pw = passwordField("new-password", t("passwordRule"));
  const code = codeBoxes(() => pw.input.focus());
  const err = alertSlot();
  // `ask`: nothing is sent yet. The code boxes and the new password show, faded and closed, under "Send code"; only
  // that button sends the code (a stray tap on Change password sends no email), then they open in place.
  let sent = !ask;
  const go = h("button", { type: "submit", class: "ta-submit wide" }, t(sent ? "savePassword" : "sendCode"));
  const lead = h("p", { class: "ta-lead" }, t(sent ? (known ? "resetLeadKnown" : "resetLead") : "pwSendLead", { email }));
  const sendCode = async () => {
    try { await asPerson(() => api("auth/reset/code", { email })); return true; }
    catch (e) { if (!sent && e.code === "CODE_WAIT") return true; setErr(err, friendly(e)); return false; }
  };
  const again = sent ? resendLink(dialog, async () => { if (await sendCode()) { code.clear(); return true; } return false; }) : h("span", {});
  const fields = h("div", { class: `ta-form ta-step${sent ? "" : " ta-waiting"}`, inert: !sent }, code.el, field(t("newPassword"), pw.el));
  const form = h("form", { class: "ta-form", novalidate: true },
    lead, fields, err, go,
    h("div", { class: "ta-links" }, onCancel ? h("button", { type: "button", class: "ta-link plain", onclick: onCancel }, t("cancel")) : h("span", {}), again));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setErr(err, "");
    if (!sent) {
      go.disabled = true;
      if (await sendCode()) {
        sent = true;
        lead.textContent = t("resetLeadKnown", { email });
        fields.inert = false;
        fields.classList.remove("ta-waiting");
        go.textContent = t("savePassword");
        again.replaceWith(resendLink(dialog, async () => { if (await sendCode()) { code.clear(); return true; } return false; }));
        code.input.focus();
      }
      go.disabled = false;
      return;
    }
    if (code.input.value.length !== 6) { setErr(err, t("typeCode")); code.input.focus(); return; }
    if (!passwordOk(pw.input.value)) { setErr(err, t("err.WEAK_PASSWORD")); pw.input.focus(); return; }
    go.disabled = true;
    try {
      const r = await api("auth/reset/finish", { email, code: code.input.value, password: pw.input.value });
      dialog.close();
      showMe(r.user); // signed in at once with the new password
      toast(t(adding ? "passwordAdded" : "passwordChanged"));
    } catch (e2) { setErr(err, friendly(e2)); } finally { go.disabled = false; }
  });
  body.append(form);
  if (sent) setTimeout(() => code.input.focus(), 50);
}

/** Opens the step this browser is at: a code on its way, the details of a new account, or the start. */
export function resume() {
  const p = state.pending;
  if (!p) return authDialog("login");
  if (p.via === "code-sent" || p.via === "password" || p.kind === "login") return codeDialog(p.kind, p.email);
  return detailsDialog();
}
