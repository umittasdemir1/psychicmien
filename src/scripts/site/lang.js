// The language the visitor chose in the menu, remembered in the browser (wizy.lang), so that the next visit to
// wizyclub.com opens in it (src/pages/index.astro reads it before the browser's own language). For members it also goes
// with the account (account/state.js), so a new browser takes it at sign-in.
export const LANG_KEY = "wizy.lang";
export const savedLang = () => { try { return localStorage.getItem(LANG_KEY) || ""; } catch { return ""; } };
export const rememberLang = (code) => { try { localStorage.setItem(LANG_KEY, code); } catch { /* private window */ } };

document.addEventListener("click", (e) => {
  const a = e.target.closest?.(".pref-langrows a[hreflang], .pref-langs a[hreflang]");
  if (a) rememberLang(new URL(a.href).pathname.split("/")[1]);
});
