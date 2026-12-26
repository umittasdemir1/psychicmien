// Only in `npm run dev`: /{lang}/orders/?demo=1 fills the orders page with made-up orders (the site's own readings),
// to look at it without a signed-in member or a running members API. Never part of the built site.
const now = Math.floor(Date.now() / 1000);
let orders = [];

export function demoOrders(ids) {
  const [a, b, c] = ids;
  const sent = (name) => ({ name, birth: "18 Ocak 1990, kadın", country: "Türkiye", questions: "1. Bu ilişki nereye gidiyor?\n2. İş değişikliği bana iyi gelir mi?\n3. Önümüzdeki üç ayda beni ne bekliyor?" });
  orders = [
    { id: "pay_wS5zFBGpydJ4Sr", status: "paid", currency: "try", total: 1249.9, refunded: 0, refundedCharged: 0, lines: [{ id: a, qty: 1 }, { id: b, qty: 2 }], at: now - 3600 * 5, asked: null,
      method: "card", details: [sent("Ayşe Yılmaz"), sent("Ayşe Yılmaz")], agreement: 1, delivered: now - 3600 * 4,
      readings: [0, 1].map((item) => ({ item, lang: "tr", until: now + 86400 * 29, text: "Sevgili Ayşe,\n\nKartların ilk söylediği şey şu: bu ilişkide söylenmeyenler, söylenenlerden fazla. Karşındaki geri çekiliyor ve sen bunu görüyorsun.\n\nÖnümüzdeki üç hafta içinde açık bir konuşma geliyor. Gel, o konuşmayı erteleme.\n\nSana uygun olabilecek bir okuma: https://wizyclub.com/tr/readings/" })) },
    { id: "pay_Q8mLx2RtVb7Kc1", status: "paid", currency: "usd", total: 24.5, refunded: 0, refundedCharged: 0, lines: [{ id: c, qty: 1 }], at: now - 86400 * 3, asked: now - 86400,
      method: "apple_pay", details: [sent("Ayşe Yılmaz")], agreement: 2, request: { reason: "not_received", note: null, status: "open", at: now - 86400, closedAt: null } },
    { id: "pay_Zt4Nw9PqHs3Fd6", status: "refunded", currency: "eur", total: 19.9, refunded: 21.5, refundedCharged: 19.9, lines: [{ id: b, qty: 1 }], at: now - 86400 * 45, asked: null,
      method: "google_pay", details: null, agreement: null, request: { reason: "wrong_order", note: null, status: "refunded", at: now - 86400 * 44, closedAt: now - 86400 * 43 } },
    { id: "cr_9f3b27aa61c04d18", status: "paid", currency: "usd", total: 0, refunded: 0, refundedCharged: 0, lines: [{ id: 900001, qty: 1 }], at: now - 86400 * 2, asked: null,
      method: "credit", details: [{ name: "Ayşe Yılmaz", birth: "18 Ocak 1990", country: "Türkiye", love: "married" }], agreement: null },
  ];
  return orders.map(listed);
}

const listed = (o) => ({ id: o.id, status: o.status, currency: o.currency, total: o.total, refunded: o.refunded, refundedCharged: o.refundedCharged, delivered: o.delivered ?? null, lines: o.lines, at: o.at, asked: o.asked });

/** The members API's two calls, answered from the made-up orders. */
export async function demoCall(path, body) {
  await new Promise((r) => setTimeout(r, 400));
  if (path.startsWith("orders/one")) {
    const o = orders.find((x) => x.id === new URLSearchParams(path.split("?")[1]).get("id"));
    if (!o) throw Object.assign(new Error("No such order."), { code: "NOT_FOUND" });
    return { order: { ...o, forgotten: o.at < now - 30 * 86400, request: o.request ?? null } };
  }
  const o = orders.find((x) => x.id === body.order);
  o.asked = now;
  o.request = { reason: body.reason, note: body.note || null, status: "open", at: now, closedAt: null };
  return { orders: orders.map(listed) };
}
