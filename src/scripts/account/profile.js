// The signed-in member's windows, as solimbic's, all of one size (moving between them changes nothing):
//   accountDialog  titled with the @username: the avatar, name and email; Edit your profile, on phones Orders (its page) and
//                  My coupons (the side panel), Membership (its page), Partner Program, Linked accounts, Agreements, Download my data;
//                  "Delete account" and "Sign out" at the foot.
//   editDialog     the profile head (avatar with its mark, the name and @username edited where they stand), date of
//                  birth, country; Change (or Add) a password, Contact preferences.
//   avatarDialog   a ready-made avatar or the member's own photo, cut to a 256 px square here.
//   contactDialog  when the code is asked (with a password), the language we write in, the newsletter, the notifications.
//   linksDialog    Google: link or unlink.
//   partnerDialog  the partner programme: a switch, the Whop username, the member's link.
//   agreementsDialog  what the member accepted (at sign-up, before each order) and when; agreementDialog shows one
//                  as a signed document, in the language it was accepted in.
//   deleteDialog   what goes, then the password (or a code from the email) to confirm.
import { menu } from "../site/dom.js";
import { pushBox, pushHome, pushRefresh } from "../site/push.js";
import { member } from "../site/member.js";
import { drawSaved, openSaved } from "../site/saved.js";
import { api, friendly } from "./api.js";
import { resetDialog } from "./auth.js";
import { asPerson } from "./person.js";
import { countryPicker, datePicker, langPicker } from "./pickers.js";
import { avatarSrc, fullName, showMe, state } from "./state.js";
import { alertSlot, codeBoxes, field, h, icon, mailToggle, modal, passwordField, resendLink, segmented, setErr, toast } from "./ui.js";
import { API, COUPONS, LANG, LEGAL, LOCALE, MEMBERSHIP, ORDERS, PARTNER, PROVIDERS, t } from "./words.js";

const me = () => state.me;
const brandImg = (src) => h("img", { class: "brand-mark", src, alt: "", width: "28", height: "28" });
const row = (label, onclick, extra = icon("chevron-right")) => h("button", { type: "button", class: "acc-row link", onclick }, h("span", {}, label), extra);
/** A row's count and pictures, as in the menu; saved.js fills them (drawSaved) by the row's data-saved. */
const savedPill = () => h("span", { class: "hashtag sv-pill", "aria-hidden": "true" }, h("span", { class: "sv-pics" }), h("span", { class: "sv-count none", translate: "no" }, "0"), icon("chevron-right"));

/** Your account, titled with the @username. Opened from the menu: back shows the menu again. */
export function accountDialog() {
  const u = me();
  const { dialog, body } = modal(u.username ? `@${u.username}` : t("yourAccount"), "account-title", { size: "acct", back: menu.open ? (d) => d.close() : null });
  const name = fullName(u);
  const out = h("button", { type: "button", class: "hashtag acc-delete acc-out" }, t("signOut"));
  out.addEventListener("click", async () => {
    out.disabled = true;
    try { await api("auth/logout", {}); showMe(null); dialog.close(); toast(t("signedOut")); }
    catch (e) { out.disabled = false; toast(friendly(e), "alert"); }
  });
  body.append(h("div", { class: "ta-content acc" },
    h("div", { class: "ta-who" }, h("img", { class: "who-avatar", src: avatarSrc(u), width: "56", height: "56", alt: "" }),
      h("span", { class: "who-text" }, h("b", { translate: "no" }, name || u.email), name ? h("small", { translate: "no" }, u.email) : null)),
    h("div", { class: "acc-list acc-menu" },
      row(t("editProfile"), () => { editDialog(); }),
      // phones only (account.css): on wide screens these two are in the menu
      h("a", { class: "acc-row link acc-phone", href: ORDERS.url, "data-saved": "orders" }, h("span", {}, ORDERS.name), savedPill()),
      h("button", { type: "button", class: "acc-row link acc-phone", "data-saved": "coupons", onclick: () => { openSaved("coupons"); } }, h("span", {}, COUPONS), savedPill()),
      MEMBERSHIP && h("a", { class: "acc-row link", href: MEMBERSHIP.url }, h("span", {}, MEMBERSHIP.name), icon("chevron-right")),
      row(t("partner"), () => { partnerDialog(); }),
      row(t("linkedAccounts"), () => { linksDialog(); }, linksPill()),
      row(t("agreements"), () => { agreementsDialog(); }),
      row(t("downloadData"), download, icon("download"))),
    h("div", { class: "ta-footer" }, h("button", { type: "button", class: "hashtag acc-delete", onclick: () => { deleteDialog(); } }, t("deleteAccount")), out)));
  drawSaved();
}

/**
 * The partner programme (#87): the switch on asks for the Whop username (the API makes them a partner and keeps the name), then
 * shows the member's link; off, the name leaves the account. `member.partner` is the one truth: the programme's page changes it too.
 */
function partnerDialog() {
  const { body } = modal(t("partner"), "partner-title", { size: "acct", back: () => { accountDialog(); } });
  const err = alertSlot();
  const sw = h("input", { class: "push-switch", type: "checkbox", role: "switch" });
  const part = h("div", {});
  const ask = () => {
    const name = h("input", { type: "text", name: "whop", required: true, maxlength: "41", dir: "ltr", autocomplete: "off", autocapitalize: "none", spellcheck: "false" });
    const go = h("button", { type: "submit", class: "ta-submit wide" }, t("partnerGet"));
    const form = h("form", { class: "ta-form", novalidate: true }, field(t("partnerName"), name), go);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setErr(err, "");
      go.disabled = sw.disabled = true;
      try { showMe((await api("partners/join", { whop: name.value })).user ?? null); draw(); }
      catch (e2) { setErr(err, e2.code === "BAD_USERNAME" ? t("partnerBadName") : friendly(e2)); }
      finally { go.disabled = sw.disabled = false; }
    });
    return form;
  };
  const link = () => {
    const out = h("input", { type: "text", readonly: true, dir: "ltr", value: `${PARTNER.home}?a=${encodeURIComponent(member.partner)}` });
    const copy = h("button", { type: "button", class: "ta-submit wide" }, t("copy"));
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(out.value); toast(t("copied")); } catch { out.select(); }
    });
    return h("div", { class: "ta-form" }, field(t("partnerLink"), out), copy, h("p", { class: "ta-why" }, t("partnerNote")));
  };
  const draw = () => {
    sw.checked = !!member.partner;
    part.replaceChildren(...(member.partner ? [link()] : []));
  };
  sw.addEventListener("change", async () => {
    setErr(err, "");
    if (sw.checked) { part.replaceChildren(ask()); part.querySelector("input").focus(); return; }
    if (!member.partner) { draw(); return; }
    sw.disabled = true;
    try { showMe((await api("partners/leave", {})).user); toast(t("partnerOffToast")); }
    catch (e) { setErr(err, friendly(e)); }
    sw.disabled = false;
    draw();
  });
  draw();
  body.append(h("div", { class: "ta-content acc" },
    h("p", { class: "ta-lead" }, t("partnerLead", { percent: PARTNER.percent })),
    h("label", { class: "push-row" }, h("span", {}, t("partnerOn")), sw),
    part, err,
    h("p", { class: "ta-why" }, h("a", { href: PARTNER.url }, t("partnerHow")))));
}

/** Everything kept about the member, as a file (api/src/export.ts). */
async function download(e) {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const data = await api("me/export");
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    h("a", { href: url, download: "wizyclub-data.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast(t("dataDownloaded"));
  } catch (err) { toast(friendly(err), "alert"); }
  btn.disabled = false;
}

/** An acceptance's name: the order it came with, or the account. */
const agreementName = (a, words = null) => {
  const order = a.kind === "order" && a.order ? a.order.replace(/^pay_/, "").slice(0, 8).toUpperCase() : "";
  if (!order) return t("agreementAccount");
  return words ? words.agreementOrder.replace("{order}", order) : t("agreementOrder", { order });
};

/** Agreements: what the member accepted, newest first; a tap opens one as the document that was signed. */
function agreementsDialog() {
  const { body } = modal(t("agreements"), "agreements-title", { size: "acct", back: () => { accountDialog(); } });
  const list = h("div", { class: "agr-list", "aria-busy": "true" });
  body.append(h("div", { class: "ta-content acc" }, h("p", { class: "ta-lead" }, t("agreementsLead")), list));
  const day = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric" });
  api("account/agreements").then(({ agreements }) => {
    list.removeAttribute("aria-busy");
    if (!agreements.length) { list.append(h("p", { class: "ta-why" }, t("agreementsEmpty"))); return; }
    list.append(...agreements.map((a) => h("button", { type: "button", class: "agr", onclick: () => { agreementDialog(a); } },
      h("span", { class: "agr-main" },
        h("span", { class: "agr-head" }, h("b", {}, agreementName(a)), h("small", {}, day.format(new Date(a.at * 1000)))),
        h("span", { class: "agr-what" }, t("agreementPolicies"))),
      icon("chevron-right"))));
  }).catch((e) => { list.removeAttribute("aria-busy"); list.append(h("p", { class: "ta-why" }, friendly(e))); });
}

/** The browser and the device a user agent names, in plain words ("Safari · iPhone"); the full string stays beside it. */
function deviceName(ua) {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox\/|FxiOS/.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [browser, os].filter(Boolean).join(" · ");
}

/**
 * One agreement as the document that was signed, on a white sheet like a PDF page, in the language it was accepted
 * in (its words from /data/legal-{lang}.json): the date it was signed at the top, the sentence beside the box, each
 * text as it read that day (kept by the API when it was accepted), and at the foot who accepted, when, from where
 * and on what. `data`, when given, is shown as it is (the local preview); `back: false` (opened from an order's page)
 * leaves out the way back to the list of agreements.
 */
export function agreementDialog(a, { data = null, back = true } = {}) {
  const { body } = modal(agreementName(a), "agreement-title", { size: "acct", back: back ? () => { agreementsDialog(); } : null });
  const sheet = h("div", { class: "agr-sheet", "aria-busy": "true" });
  body.append(h("div", { class: "ta-content acc" }, sheet));
  const asked = data ? Promise.resolve({ agreement: data }) : api(`account/agreement?id=${encodeURIComponent(a.id)}`);
  asked.then(async ({ agreement: g }) => {
    const words = (await fetch(LEGAL.docs[g.lang] ?? LEGAL.docs[LANG]).then((r) => r.json())).doc;
    const loc = g.lang;
    const when = new Date(g.at * 1000);
    const day = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric" }).format(when);
    const time = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short" }).format(when);
    const s = g.signer || {};
    const line = (label, ...value) => (value.some(Boolean) ? [h("dt", {}, label), h("dd", {}, ...value)] : []);
    const html = (markup) => { const d = h("div", { class: "agr-doc-html" }); d.innerHTML = markup; return d; };
    const device = s.device ? [deviceName(s.device) || s.device, deviceName(s.device) ? h("small", { dir: "ltr" }, s.device) : null] : [];
    const doc = h("article", { class: "agr-doc", lang: loc, dir: loc === "ar" ? "rtl" : "ltr" },
      h("header", { class: "agr-doc-top" },
        h("img", { class: "agr-doc-logo", src: "/images/logo-light.svg", alt: "", width: "120", height: "32" }),
        h("span", {}, words.docSigned.replace("{date}", day))),
      h("h3", { class: "agr-doc-title" }, a.kind === "order" ? words.docOrder : words.docAccount),
      a.kind === "order" && a.order ? h("p", { class: "agr-doc-ref" }, agreementName(a, words)) : null,
      g.statement ? h("section", { class: "agr-doc-part" },
        h("h4", {}, words.docStatement),
        h("p", { class: "agr-doc-box" }, h("span", { class: "agr-doc-tick", "aria-hidden": "true" }, icon("check")), g.statement)) : null,
      ...g.texts.map((x) => h("section", { class: "agr-doc-part", lang: x.lang },
        x.html ? [h("h4", {}, x.title), html(x.html)] : [h("h4", {}, LEGAL.pages[x.page]?.name ?? x.page), h("p", { class: "agr-doc-missing" }, words.docMissing)])),
      h("footer", { class: "agr-doc-sign" },
        h("h4", {}, words.docDetails),
        h("dl", {},
          ...line(words.docName, s.name),
          ...line(words.docEmail, s.email ? h("span", { dir: "ltr" }, s.email) : null),
          ...line(words.docTime, time),
          ...line(words.docIp, s.ip ? h("span", { dir: "ltr" }, s.ip) : null),
          ...line(words.docPlace, s.place),
          ...line(words.docDevice, ...device),
          ...(a.kind === "order" && a.order ? line(words.docOrderNo, h("span", { dir: "ltr" }, a.order)) : [])),
        h("p", { class: "agr-doc-note" }, words.docNote)));
    sheet.removeAttribute("aria-busy");
    sheet.append(doc);
    requestAnimationFrame(() => sheet.classList.add("is-in"));
  }).catch((e) => { sheet.removeAttribute("aria-busy"); sheet.append(h("p", { class: "ta-why" }, friendly(e))); });
}

/** The linked accounts' marks in a glass pill: coloured when linked, faint when not; checked again as it opens. */
function linksPill() {
  const marks = PROVIDERS.map(([p, , logo]) => h("span", { class: `wl-logo${me().links?.some((x) => x.provider === p) ? "" : " off"}`, "data-p": p }, brandImg(logo)));
  api("account/links").then((r) => { if (me()) me().links = r.links; for (const m of marks) m.classList.toggle("off", !r.links.some((x) => x.provider === m.dataset.p)); }).catch(() => {});
  return h("span", { class: "hashtag who-links", "aria-hidden": "true" }, marks, icon("chevron-right"));
}

/**
 * Edit your profile: a compact head (the avatar with its mark; the name and the @username, each turned into fields
 * right where they stand by a tap), then the date of birth and the country; the password and contact rows under them.
 */
export function editDialog() {
  const u = me();
  const { dialog, body } = modal(u.username ? `@${u.username}` : t("yourDetails"), "details-title", { sticky: true, size: "acct", back: (d) => { accountDialog(); } });
  const fn = h("input", { name: "given-name", autocomplete: "given-name", value: u.firstName || "", placeholder: t("firstName"), "aria-label": t("firstName") });
  const ln = h("input", { name: "family-name", autocomplete: "family-name", value: u.lastName || "", placeholder: t("lastName"), "aria-label": t("lastName") });
  const uname = h("input", { name: "username", value: u.username || "", autocomplete: "off", spellcheck: "false", autocapitalize: "off", maxlength: "30", dir: "ltr", "aria-label": t("username") });
  const dice = h("button", { type: "button", class: "un-dice", "aria-label": t("suggestUsername"), title: t("suggestUsername"),
    onclick: async () => { dice.disabled = true; try { uname.value = (await api("username/suggest")).username; } catch { /* keep it */ } finally { dice.disabled = false; uname.focus(); } } }, icon("dices"));
  const bd = datePicker(u.birthDate);
  const country = countryPicker(u.country || "");
  const err = alertSlot();
  const save = h("button", { type: "submit", class: "hashtag tag-btn strong" }, t("save"));

  // A line of words; a tap swaps them for fields of the same size and font (a line under them is the only sign), in a
  // row of fixed height: nothing around it moves. Leaving the fields, or Enter, shows the words again.
  const inline = (text, cls, fields, focusEl) => {
    const words = h("span", { class: "det-text", translate: "no", role: "button", tabindex: "0", title: t("tapToChange") });
    const view = h("span", { class: "det-line" }, words);
    const edit = h("span", { class: "det-edit", hidden: true }, fields);
    const paint = () => { words.textContent = text(); };
    const open = () => { view.hidden = true; edit.hidden = false; focusEl.focus(); focusEl.select?.(); };
    words.addEventListener("click", open);
    words.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    edit.addEventListener("focusout", () => setTimeout(() => { if (!edit.contains(document.activeElement)) { view.hidden = false; edit.hidden = true; paint(); } }, 0));
    edit.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); document.activeElement?.blur?.(); } });
    paint();
    return h("div", { class: `det-row ${cls}` }, view, edit);
  };
  // the mark on the avatar: the default one asks for a picture (upload); any other offers to change it (pen)
  const pic = h("img", { class: "det-avatar", src: avatarSrc(u), alt: "", width: "96", height: "96" });
  const badge = h("button", { type: "button", class: "det-upload", onclick: () => avatarDialog(() => { pic.src = avatarSrc(); paintBadge(); }) });
  const paintBadge = () => {
    const plain = !me().avatar;
    badge.setAttribute("aria-label", t(plain ? "uploadPicture" : "changeAvatar"));
    badge.title = badge.getAttribute("aria-label");
    badge.replaceChildren(icon(plain ? "upload" : "pencil"));
  };
  paintBadge();
  const face = h("div", { class: "det-face" }, h("div", { class: "det-pic" }, pic, badge),
    inline(() => [fn.value.trim(), ln.value.trim()].filter(Boolean).join(" ") || t("yourName"), "det-name", [fn, ln], fn),
    inline(() => `@${uname.value.trim().replace(/^@/, "") || "…"}`, "det-user", [h("span", { class: "un-at" }, "@"), uname, dice], uname));

  // a new password: the code goes only when the member taps "Send code" in that window (resetDialog's `ask`)
  const passwordRow = () => resetDialog(me().email, { known: true, adding: !me().hasPassword, ask: true, onCancel: () => editDialog() });
  const form = h("form", { class: "ta-form det-form", novalidate: true },
    face,
    h("div", { class: "ta-field" }, h("span", { class: "ta-label" }, h("span", {}, t("birthDate"))), bd.el),
    h("div", { class: "ta-field" }, h("span", { class: "ta-label" }, h("span", {}, t("country"))), country.el),
    h("div", { class: "acc-list det-password" },
      row(t(u.hasPassword ? "changePassword" : "addPassword"), passwordRow),
      row(t("contactPrefs"), () => { contactDialog(); })),
    err,
    h("div", { class: "ta-footer" }, h("button", { type: "button", class: "hashtag tag-btn", onclick: () => dialog.close() }, t("cancel")), save));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setErr(err, "");
    if (!fn.value.trim() || !ln.value.trim()) { setErr(err, t("typeName")); face.querySelector(".det-name .det-text").click(); return; }
    if (!bd.value) { setErr(err, t("err.NO_BIRTH_DATE")); return; }
    save.disabled = true;
    try {
      const r = await api("profile", { firstName: fn.value, lastName: ln.value, birthDate: bd.value, country: country.value, username: uname.value });
      showMe(r.user);
      dialog.close();
      toast(t("saved"));
    } catch (e2) {
      setErr(err, friendly(e2));
      if (e2.code === "BAD_USERNAME" || e2.code === "USERNAME_TAKEN") face.querySelector(".det-user .det-text").click();
    } finally { save.disabled = false; }
  });
  body.append(form);
}

/** The avatar: one of the ready-made ones (DiceBear, CC0) or the member's own photo, cut to a 256 px square here. */
function avatarDialog(onDone) {
  const { dialog, body } = modal(t("chooseAvatar"), "avatar-title", { sticky: true, over: true, size: "acct", back: (d) => d.close() });
  const err = alertSlot();
  const PRESETS = ["notionists", "lorelei", "open-peeps", "thumbs"].flatMap((s) => [1, 2, 3, 4, 5, 6].map((n) => `${s}-${n}`));
  const saveAvatar = async (payload) => {
    setErr(err, "");
    try { const r = await api("account/avatar", payload); showMe(r.user); dialog.close(); onDone?.(); toast(t("saved")); }
    catch (e) { setErr(err, friendly(e)); }
  };
  const current = me().avatar || "";
  const tile = (src, payload, on) => h("button", { type: "button", class: "av-tile", "aria-pressed": String(on), "aria-label": t("avatar"), onclick: () => saveAvatar(payload) },
    h("img", { src, alt: "", width: "64", height: "64", loading: "lazy" }));
  const file = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/heic", hidden: true });
  file.addEventListener("change", async () => {
    const f = file.files?.[0];
    file.value = "";
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const side = Math.min(bmp.width, bmp.height), c = document.createElement("canvas");
      c.width = c.height = 256;
      c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
      bmp.close?.();
      await saveAvatar({ photo: c.toDataURL("image/jpeg", 0.88) });
    } catch { setErr(err, t("err.BAD_PHOTO")); }
  });
  body.append(h("div", { class: "ta-form" },
    h("button", { type: "button", class: "av-upload", onclick: () => file.click() }, icon("upload"), h("span", {}, h("b", {}, t("uploadPhoto")), h("small", {}, t("uploadNote")))), file,
    current ? h("button", { type: "button", class: "av-remove", onclick: () => saveAvatar({ preset: null }) }, icon("trash"), h("span", {}, t("removeAvatar"))) : null,
    h("p", { class: "ta-or" }, t("orPick")),
    h("div", { class: "av-grid" }, tile("/images/avatar.png", { preset: null }, !current), PRESETS.map((p) => tile(`/images/avatars/${p}.svg`, { preset: p }, current === `preset:${p}`))),
    err));
}

/**
 * Contact preferences: when the sign-in code is asked (members with a password; without one, it always is), the
 * language of our emails, the newsletter, and what this device is told about. Each choice is saved at once.
 * `push`: opened for the notifications (the bell), so the window stands at them; `sign`: a sign's page asked.
 */
export function contactDialog({ push = false, sign } = {}) {
  const u = me();
  const { dialog, body } = modal(t("contactPrefs"), "contact-title", { size: "acct", back: (d) => { editDialog(); } });
  const twofaNote = h("p", { class: "ta-why acc-note" });
  const drawTwofa = () => { twofaNote.textContent = t(!me().hasPassword ? "twofaNoPassword" : me().twofa ? "twofaEvery" : "twofaNeeded"); };
  const twofa = segmented([["0", t("whenNeeded"), "shield"], ["1", t("everyTime"), "shield-check"]], u.twofa || !u.hasPassword ? "1" : "0", async (v, undo) => {
    if (!me().hasPassword) { undo(); toast(t("twofaNoPassword"), "shield"); return; }
    try { const r = await api("account/twofa", { on: v === "1" }); showMe(r.user); drawTwofa(); toast(t(v === "1" ? "twofaOnToast" : "twofaOffToast")); }
    catch (e) { undo(); toast(friendly(e), "alert"); }
  });
  drawTwofa();
  // the language we write in, in the menu's language pills; until one is chosen it is the site's
  const langs = langPicker(u.contactLang || u.lang || LANG, async (code, name) => {
    const r = await api("account/contact", { lang: code });
    showMe(r.user);
    toast(t("writeIn", { lang: name }));
  }).el;
  const news = mailToggle(!!u.news);
  news.addEventListener("click", async () => {
    const on = news.getAttribute("aria-checked") !== "true";
    news.setAttribute("aria-checked", String(on));
    news.disabled = true;
    try { const r = await api("account/news", { news: on }); showMe(r.user); toast(t(on ? "subscribed" : "unsubscribed")); }
    catch (e) { news.setAttribute("aria-checked", String(!on)); toast(friendly(e), "alert"); }
    finally { news.disabled = false; }
  });
  // the sign's week, every Monday: a choice of its own
  const weekly = mailToggle(!!u.weekly);
  weekly.setAttribute("aria-label", t("weekly"));
  weekly.addEventListener("click", async () => {
    const on = weekly.getAttribute("aria-checked") !== "true";
    weekly.setAttribute("aria-checked", String(on));
    weekly.disabled = true;
    try { const r = await api("account/weekly", { on }); showMe(r.user); toast(t(on ? "weeklyOn" : "weeklyOff")); }
    catch (e) { weekly.setAttribute("aria-checked", String(!on)); toast(friendly(e), "alert"); }
    finally { weekly.disabled = false; }
  });
  body.append(h("div", { class: "ta-content acc" },
    h("div", { class: "acc-list contact-list" },
      h("div", { class: "acc-row tall" }, h("span", {}, t("signInCode")), twofa),
      twofaNote,
      h("div", { class: "acc-row tall" }, h("span", {}, t("contactLang")), langs),
      h("p", { class: "ta-why acc-note" }, t("contactLangNote")),
      h("div", { class: "acc-row" }, h("span", {}, t("newsletter")), news),
      h("div", { class: "acc-row" }, h("span", {}, t("weekly")), weekly),
      pushBox)));
  // the box is the page's own (PushDialog.astro): it goes back when this window closes, unless a newer one took it
  dialog.addEventListener("close", () => { if (dialog.contains(pushBox)) pushHome(); });
  pushRefresh(sign);
  if (push) pushBox.scrollIntoView({ block: "start" });
}

/** Linked accounts: Google and the others switched on, linked (its email under it, "Unlink") or not ("Link", which goes there and back here). */
export function linksDialog(back = {}) {
  const { body } = modal(t("linkedAccounts"), "links-title", { size: "acct", back: (d) => { accountDialog(); } });
  const err = alertSlot(back.error || "");
  const list = h("div", { class: "acc-list links-list" });
  const link = (p) => { location.href = `${API}/auth/${p}?${new URLSearchParams({ link: "1", back: location.pathname + location.search, lang: LANG })}`; };
  const keep = (r) => { if (me()) me().links = r.links; return r; };
  const draw = (data) => list.replaceChildren(...PROVIDERS.map(([p, name, logo]) => {
    const on = data?.links.find((x) => x.provider === p);
    const sub = !data ? h("small", {}, h("span", { class: "skel link-sk" })) : on ? h("small", { translate: "no" }, on.email || t("linked")) : h("small", {}, t("notLinked"));
    const btn = !data ? h("span", { class: "hashtag acc-delete acc-out skel link-btn-sk", "aria-hidden": "true" })
      : on ? h("button", { type: "button", class: "hashtag acc-delete acc-out", onclick: async (e) => {
          e.currentTarget.disabled = true;
          setErr(err, "");
          try { draw(keep(await api("account/unlink", { provider: p }))); toast(t("unlinkedToast", { p: name })); }
          catch (e2) { setErr(err, friendly(e2)); draw(data); }
        } }, t("unlink"))
        : h("button", { type: "button", class: "hashtag acc-delete acc-out", disabled: data.ready?.[p] === false, onclick: () => link(p) }, t("link"));
    return h("div", { class: "acc-row link-row" },
      h("span", { class: "link-id" }, h("span", { class: "link-logo" }, brandImg(logo)), h("span", { class: "link-text" }, h("b", {}, name), sub)), btn);
  }));
  // shown at once from what the page knows, then checked again (it may have been linked on another device)
  const known = me()?.links ? { links: me().links, ready: {} } : null;
  draw(known);
  api("account/links").then((r) => draw(keep(r))).catch((e) => { if (!known) setErr(err, friendly(e)); });
  body.append(h("div", { class: "ta-content acc" }, list, err));
  const linked = PROVIDERS.find(([p]) => p === back.linked);
  if (linked) toast(t("linkedToast", { p: linked[1] }));
}

/** Deleting the account: what goes, then the password (members who have one) or a code from the email to confirm. */
function deleteDialog() {
  const u = me();
  const { dialog, body } = modal(t("deleteTitle"), "delete-title", { sticky: true, size: "acct", back: () => accountDialog() });
  const pw = u.hasPassword ? passwordField("current-password", t("yourPassword")) : null;
  const code = u.hasPassword ? null : codeBoxes();
  const err = alertSlot();
  // without a password the code is sent only when asked (a stray tap sends no email): the button first sends it, then
  // the code boxes open and it becomes the red "delete for good"
  let sent = !!pw;
  const go = h("button", { type: "submit", class: `ta-submit wide${sent ? " danger" : ""}` }, t(sent ? "deleteForGood" : "sendCode"));
  const sendCode = async () => {
    try { await api("account/delete/code", {}); return true; }
    catch (e) { if (e.code === "CODE_WAIT") return true; setErr(err, friendly(e)); return false; }
  };
  const confirm = pw
    ? field(t("confirmWithPassword"), pw.el)
    : h("div", { class: "ta-field ta-step ta-waiting", inert: true }, h("span", { class: "ta-label" }, h("span", {}, t("confirmWithCode", { email: u.email }))), code.el);
  const ask = pw ? null : h("p", { class: "ta-why" }, t("deleteSendLead", { email: u.email }));
  const again = h("span", {}); // "send a new code" takes its place once the first code is out
  const form = h("form", { class: "ta-form", novalidate: true },
    h("p", { class: "ta-lead" }, t("deleteLead")),
    h("p", { class: "ta-why" }, t("deleteWhy")),
    ask, confirm, err, go,
    h("div", { class: "ta-links" }, h("button", { type: "button", class: "ta-link plain", onclick: () => accountDialog() }, t("keepAccount")), again));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setErr(err, "");
    if (!sent) {
      go.disabled = true;
      if (await sendCode()) {
        sent = true;
        ask.remove();
        confirm.inert = false;
        confirm.classList.remove("ta-waiting");
        again.replaceWith(resendLink(dialog, sendCode));
        go.textContent = t("deleteForGood");
        go.classList.add("danger");
        code.input.focus();
      }
      go.disabled = false;
      return;
    }
    if (pw && !pw.input.value) { setErr(err, t("typePassword")); pw.input.focus(); return; }
    if (code && code.input.value.length !== 6) { setErr(err, t("typeCode")); code.input.focus(); return; }
    go.disabled = true;
    try {
      await api("account/delete", pw ? { password: pw.input.value } : { code: code.input.value });
      showMe(null);
      dialog.close();
      toast(t("deleted"));
    } catch (e2) { setErr(err, friendly(e2)); } finally { go.disabled = false; }
  });
  body.append(form);
  if (pw) setTimeout(() => pw.input.focus(), 50);
}
