// The partner programme (#36): joining, and the share of a mixed cart, which Whop does not pay.
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error: browser code, without types
import { partnerIn, sourceOf } from "../../src/scripts/site/source.js";
// @ts-expect-error: browser code, without types
import { shareLink, shareTargets } from "../../src/scripts/share-link.js";
import { PARTNERS } from "../../src/config/site.ts";
import { PARTNER_PERCENT } from "../src/partners.ts";
import { iso, now, SITE, world } from "./world.ts";

const setup = (affiliates: string[] = []) => {
  const x = world(), asked: { path: string; body: any }[] = [];
  const base = globalThis.fetch;
  globalThis.fetch = (async (input: string, init: any = {}) => {
    const path = String(input).replace("https://api.whop.com/api/v1", "");
    if (!path.startsWith("/affiliates")) return base(input, init);
    if ((init.method ?? "GET") === "GET") return Response.json({ data: affiliates.map((username) => ({ id: "aff_1", user: { username } })) });
    const body = JSON.parse(init.body); asked.push({ path, body });
    if (path === "/affiliates" && body.user_identifier === "nobody") return new Response("{}", { status: 404 });
    return Response.json({ id: "aff_1", user: { username: "Ayse" } });
  }) as never;
  const join = async (whop: unknown) => {
    const r = await x.raw_run(new Request("https://api.wizyclub.com/partners/join", { method: "POST", headers: { origin: SITE, "content-type": "application/json", "cf-connecting-ip": String(Math.random()) }, body: JSON.stringify({ whop }) }));
    return { status: r.status, ...((await r.json()) as any) };
  };
  const buy = async (id: string, readings: string[], source: string, o: object = {}) => {
    x.w.payments.set(id, { id, currency: "try", total: { amount: "200" }, usd_total: { amount: "5" }, refunded_amount: { amount: "0" }, paid_at: iso(now()), user: { email: "b@x.test", username: "buyer" },
      metadata: { lang: "tr", source, ...Object.fromEntries(readings.map((r, i) => [`${i + 1}_reading`, r])) }, ...o });
    return x.event("payment.succeeded", { id });
  };
  const told = () => x.mails.filter((m) => m.subject.startsWith("Ortaklık payı"));
  return { x, asked, join, buy, told };
};

test("joining: a first-payment rule on every membership plan sold, and never by an email or an id", async () => {
  const { asked, join } = setup();
  assert.equal(PARTNER_PERCENT, PARTNERS.percent);
  assert.deepEqual(await join(" @Ayse "), { status: 200, ok: true, name: "Ayse" });
  assert.equal(asked[0].body.user_identifier, "ayse");
  assert.deepEqual(asked.slice(1).map((a) => a.body.plan_id).sort(), ["plan_plus", "plan_plus_try", "plan_premium", "plan_premium_try"]);
  assert.ok(asked.slice(1).every((a) => a.body.applies_to_payments === "first_payment" && a.body.commission_value === 15));
  const before = asked.length;
  for (const bad of ["a@x.test", "user_abc", "123456789", "", null, "a b"]) assert.equal((await join(bad)).error.code, "BAD_USERNAME", String(bad));
  assert.equal(asked.length, before);
  assert.equal((await join("nobody")).error.code, "NO_SUCH_USER");
});

test("a mixed cart from a partner's link: the shop is told once what to send", async () => {
  const { buy, told, x } = setup(["Ayse"]);
  await buy("pay_mix", ["110008 x1", "330003 x1"], "partner|ayse|instagram");
  await x.event("payment.succeeded", { id: "pay_mix" });
  assert.equal(told().length, 1);
  assert.match(told()[0].text, /@ayse/); assert.match(told()[0].text, /30,00/); assert.match(told()[0].text, /0,75/);
  assert.equal((x.raw.prepare("SELECT source FROM orders WHERE id = 'pay_mix'").get() as any).source, "partner|ayse|instagram");
  x.w.payments.get("pay_mix").refunded_amount = { amount: "200" };
  await x.event("refund.created", { payment: { id: "pay_mix" } });
  assert.match(x.mails.find((m) => m.subject.startsWith("İade yapıldı"))!.text, /@ayse.*gönderme/);
});

test("nothing to send by hand: one reading, no partner, a stranger's name, the partner's own purchase", async () => {
  const { buy, told } = setup(["ayse", "buyer"]);
  await buy("pay_1", ["110008 x3"], "partner|ayse");
  await buy("pay_2", ["110008 x1", "330003 x1"], "instagram|bio");
  await buy("pay_3", ["110008 x1", "330003 x1"], "partner|stranger");
  await buy("pay_4", ["110008 x1", "330003 x1"], "partner|buyer");
  assert.equal(told().length, 0);
});

test("the partner in a link", () => {
  for (const [q, want] of [["?a=Ayse", "ayse"], ["?a=@ay-se_1", "ay-se_1"], ["?a=<b>", null], ["?a=", null], ["", null]] as const) assert.equal(partnerIn(`https://wizyclub.com/tr/${q}`), want);
});

test("the share button's link: the partner and the button are both read back from it", () => {
  const page = "https://wizyclub.com/tr/readings/kariyer-210003/";
  assert.equal(shareLink(page, null), `${page}?utm_source=share`);
  const mine = shareLink(page, "Ay.se_1");
  assert.equal(mine, `${page}?a=Ay.se_1&utm_source=share`);
  assert.equal(partnerIn(mine), "ay.se_1"); assert.equal(sourceOf(mine), "share");
  const to = shareTargets(page, "ayse", "Aşk & Kariyer Falı", "https://img.wizyclub.com/a.jpg");
  const sent = { whatsapp: new URL(to.whatsapp).searchParams.get("text")!.split("\n")[1]!, x: new URL(to.x).searchParams.get("url")!, telegram: new URL(to.telegram).searchParams.get("url")!, pinterest: new URL(to.pinterest).searchParams.get("url")! };
  for (const [network, link] of Object.entries(sent)) { assert.equal(partnerIn(link), "ayse"); assert.equal(sourceOf(link), `share|${network}`); }
  assert.ok(to.whatsapp.includes("%26")); // the name's own & does not cut the message
});
