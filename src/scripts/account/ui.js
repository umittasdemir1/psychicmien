// The parts every account screen is built from, as in solimbic's (site/v1.js there): a window (<dialog>) in the shared
// glass frame, the "done" note at the top of the screen, the fixed problem line, fields, the password eye, the six code
// boxes, "send a new code" with its minute, a two- or three-part choice and the newsletter switch.
// Icons are Lucide, drawn at build time into <template id="account-kit"> (src/components/site/AccountKit.astro).
import { holdPage } from "../site/hold-page.js";
import { t } from "./words.js";

/** An element: h("p", { class: "x", onclick }, child, "text", [more], null). */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}

const art = document.getElementById("account-kit").content;
/** A Lucide icon by its name ("chevron-left"), or a drawing ("mail-toggle"). */
export const icon = (name) => art.querySelector(`[data-icon="${name}"]`).cloneNode(true);

// Keyboard use is remembered, so the focus handed back when a window closes shows a ring only for Tab users.
let tabbing = false;
addEventListener("keydown", (e) => { if (e.key === "Tab") tabbing = true; });
addEventListener("pointerdown", () => { tabbing = false; });

/**
 * A window. `sticky`: a click outside does not close it (a half-typed form would be lost). `over`: it opens over the
 * open one (the avatars over Edit profile) instead of replacing it. `back`: a back mark left of the title.
 * `size: "acct"`: the account steps' one fixed size, so moving between them changes nothing.
 */
export function modal(titleText, id, { sticky = false, over = false, back = null, size = "" } = {}) {
  // moving from one step to the next (or back) swaps the windows in place: the new one opens over the old one at once,
  // without the opening rise, and only then the old one closes, so the dimmed page behind never flickers
  const prev = over ? null : document.querySelector("dialog.acct-dialog[open]");
  const title = h("h2", { id }, titleText);
  const body = h("div", { class: "ta-body" });
  const close = h("button", { class: "ta-close ta-x", type: "button", "aria-label": t("close"), title: t("close"), onclick: () => dialog.close() }, icon("x"));
  const backBtn = back ? h("button", { class: "ta-close ta-back", type: "button", "aria-label": t("back"), title: t("back"), onclick: () => back(dialog) }, icon("chevron-left")) : null;
  const dialog = h("dialog", { class: `glass-dialog acct-dialog${size ? ` ${size}` : ""}${prev ? " swap" : ""}`, "aria-labelledby": id, tabindex: "-1" },
    h("div", { class: back ? "ta-head with-back" : "ta-head" }, backBtn, title, close), body);
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (!tabbing) requestAnimationFrame(() => { const a = document.activeElement; if (a && a !== document.body && !a.closest("dialog")) a.blur(); });
  }, { once: true });
  dialog.addEventListener("click", (e) => {
    if (sticky) return;
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });
  holdPage(dialog);
  document.body.append(dialog);
  dialog.showModal();
  prev?.close();
  // the window takes the focus itself, not its first button (phones drew a ring round the back mark)
  dialog.focus({ focusVisible: false });
  return { dialog, title, body, close };
}

/** The "done" note: a round mark and the words, at the top of the screen, gone after a moment. */
export function toast(words, mark = "check") {
  document.querySelector(".toast")?.remove();
  const note = h("div", { class: `toast${mark === "check" ? "" : " plain"}`, role: "status", "aria-live": "polite" },
    h("span", { class: "toast-text" }, h("span", { class: "toast-check", "aria-hidden": "true" }, icon(mark)), h("span", { class: "toast-words" }, words)));
  // inside the open window when there is one: a window sits in the browser's top layer, above anything on the page
  ([...document.querySelectorAll("dialog[open]")].pop() || document.body).append(note);
  setTimeout(() => { note.classList.add("out"); setTimeout(() => note.remove(), 350); }, 1600);
}

/** Where a problem is shown: a slot of fixed height, always there, so nothing moves when a message comes or goes. */
export const alertSlot = (text = "") => { const el = h("div", { class: "ta-error", role: "alert" }); if (text) setErr(el, text); return el; };
export function setErr(el, text, { note = "" } = {}) {
  if (!text) { el.replaceChildren(); return; }
  el.replaceChildren(icon("alert"), h("div", { class: "ta-error-text" }, h("b", {}, text), note ? h("span", {}, note) : null));
}

/** A labelled field; `extra` sits at the label's end ("Forgot password?"). */
export const field = (label, input, extra) => h("label", { class: "ta-field" }, h("span", { class: "ta-label" }, h("span", {}, label), extra || null), input);
export const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
/** Solimbic's password rule, as the API's: 8 or more characters, letters and a number. */
export const passwordOk = (v) => v.length >= 8 && /\p{L}/u.test(v) && /\d/.test(v);

export function emailInput(value = "") {
  return h("input", { type: "email", name: "email", autocomplete: "email", inputmode: "email", placeholder: t("emailHint"), required: true, value, spellcheck: "false", autocapitalize: "off" });
}

/** A password field with the eye that shows or hides it. Pressing the eye keeps the caret where it was. */
export function passwordField(autocomplete, placeholder) {
  const input = h("input", { type: "password", name: "password", autocomplete, placeholder, spellcheck: "false", autocapitalize: "off" });
  const eye = h("button", { type: "button", class: "pw-eye" });
  const draw = () => {
    const shown = input.type === "text";
    eye.replaceChildren(icon(shown ? "eye" : "eye-off"));
    eye.setAttribute("aria-label", t(shown ? "hidePassword" : "showPassword"));
    eye.title = eye.getAttribute("aria-label");
  };
  let had = false;
  eye.addEventListener("pointerdown", () => { had = document.activeElement === input; });
  eye.addEventListener("mousedown", (e) => e.preventDefault());
  eye.addEventListener("click", (e) => {
    e.preventDefault(); // inside a <label>: the press is the eye's alone
    input.type = input.type === "password" ? "text" : "password";
    draw();
    if (had) input.focus(); else eye.blur();
  });
  draw();
  return { input, el: h("div", { class: "pw-wrap" }, input, eye) };
}

/** Six boxes, one per digit, with one real input over them (paste and the phone's code fill-in both work). */
export function codeBoxes(onSix) {
  const input = h("input", { class: "code-input", type: "text", name: "code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", pattern: "[0-9]*", "aria-label": t("code"), dir: "ltr" });
  const boxes = Array.from({ length: 6 }, () => h("span", { "aria-hidden": "true" }));
  const paint = () => {
    const v = input.value, focused = document.activeElement === input;
    boxes.forEach((b, i) => { b.textContent = v[i] || ""; b.classList.toggle("on", focused && i === Math.min(v.length, 5)); });
  };
  input.addEventListener("focus", paint);
  input.addEventListener("blur", paint);
  input.addEventListener("input", () => { input.value = input.value.replace(/\D/g, "").slice(0, 6); paint(); if (input.value.length === 6) onSix?.(); });
  return { input, el: h("div", { class: "code-boxes", dir: "ltr" }, boxes, input), clear: () => { input.value = ""; paint(); input.focus(); } };
}

/** "Send a new code", open a minute after the last one (the API's own wait). `send` answers whether it went. */
export function resendLink(dialog, send) {
  const again = h("button", { type: "button", class: "ta-link", disabled: true });
  let wait = 60, timer = 0;
  const tick = () => { again.disabled = wait > 0; again.textContent = wait > 0 ? t("resendIn", { n: wait }) : t("resend"); };
  const count = () => { clearInterval(timer); wait = 60; tick(); timer = setInterval(() => { wait--; tick(); if (wait <= 0) clearInterval(timer); }, 1000); };
  count();
  dialog.addEventListener("close", () => clearInterval(timer));
  again.addEventListener("click", async () => { again.disabled = true; if (await send()) count(); else tick(); });
  return again;
}

/** A choice of two or three in the glass pill, a dark pill sliding under the chosen one. `undo` slides it back. */
export function segmented(options, value, onPick) {
  const knob = h("span", { class: "seg-knob", "aria-hidden": "true" });
  const btns = options.map(([v, label, mark]) => h("button", { type: "button", role: "radio", class: "seg-opt", "aria-checked": String(v === value), "data-v": v },
    mark ? icon(mark) : null, h("span", {}, label)));
  const el = h("div", { class: "seg hashtag", role: "radiogroup" }, knob, btns);
  const place = () => {
    const on = btns.find((b) => b.getAttribute("aria-checked") === "true");
    if (!on) return;
    // measured from the left in both directions (offsetLeft), so the knob sits by its physical left (account.css)
    knob.style.inlineSize = `${on.offsetWidth}px`;
    knob.style.translate = `${on.offsetLeft - 3}px 0`;
  };
  btns.forEach((b) => b.addEventListener("click", () => {
    if (b.getAttribute("aria-checked") === "true") return;
    const prev = btns.find((x) => x.getAttribute("aria-checked") === "true");
    btns.forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    place();
    onPick(b.dataset.v, () => { btns.forEach((x) => x.setAttribute("aria-checked", String(x === prev))); place(); });
  }));
  requestAnimationFrame(() => { el.classList.add("still"); place(); requestAnimationFrame(() => el.classList.remove("still")); });
  return el;
}

/** The newsletter switch, made like the light/dark one: a grey rainy sky when off, sun and sea when on. */
export function mailToggle(on) {
  const sw = icon("mail-toggle");
  sw.setAttribute("aria-checked", String(on));
  sw.setAttribute("aria-label", t("newsletter"));
  return sw;
}

/** A small ✕ inside a filled field that empties it. */
export const clearBtn = (onClear) => h("button", { type: "button", class: "f-clear", "aria-label": t("clear"), title: t("clear"), hidden: true,
  onmousedown: (e) => e.preventDefault(), onclick: (e) => { e.stopPropagation(); onClear(); } }, icon("x"));
