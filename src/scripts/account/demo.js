// Only in `npm run dev`: ?agreement=demo opens an order's agreement filled with made-up details, to look at the
// document without a real order or a running members API. The texts and the sentence are the site's own.
import { agreementDialog } from "./profile.js";
import { LANG, LEGAL } from "./words.js";

export async function demoAgreement({ back = true } = {}) {
  const legal = await fetch(LEGAL.docs[LANG]).then((r) => r.json());
  const texts = ["terms", "refunds", "delivery"].map((p) => legal.pages[p]).map((x) => ({ v: x.v, page: x.v.split("/")[0], lang: x.v.split("/")[1], title: x.title, html: x.html }));
  const a = { id: 0, kind: "order", order: "pay_wS5zFBGpydJ4Sr", at: Math.floor(Date.now() / 1000) };
  agreementDialog(a, { data: {
    ...a,
    lang: LANG,
    statement: legal.boxes.checkout.text,
    texts,
    signer: {
      name: "Ayşe Yılmaz",
      email: "ayse@example.com",
      ip: "203.0.113.42",
      place: "Istanbul, TR",
      device: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
    },
  }, back });
}
