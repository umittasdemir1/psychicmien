// "Remind me" at checkout (#73): asked for by a guest, one email three hours later, none for one who has paid.
import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetReminders, sendReminders } from "../src/remind.ts";
import { DAY, now, SITE, world } from "./world.ts";

const post = async (x: ReturnType<typeof world>, path: string, b: object) => {
  const r = await x.raw_run(new Request(`https://api.wizyclub.com${path}`, { method: "POST", headers: { origin: SITE, "content-type": "application/json", "cf-connecting-ip": String(Math.random()) }, body: JSON.stringify(b) }));
  return { status: r.status, ...((await r.json()) as any) };
};
const lines = [{ id: 900001, qty: 2 }];
const setup = () => { const x = world(); x.raw.exec("UPDATE products SET status = 'active' WHERE id = 900001"); return x; };

test("one email after three hours, in their language, and not a second one that day", async () => {
  const x = setup(), t = now();
  assert.equal((await post(x, "/cart/remind", { email: "nope", lines })).error.code, "BAD_EMAIL");
  assert.equal((await post(x, "/cart/remind", { email: "a@x.test", lines: [{ id: 5 }] })).error.code, "BAD_REQUEST");
  assert.equal((await post(x, "/cart/remind", { email: "A@x.test", lang: "tr", lines })).ok, true);
  await sendReminders(x.env, t + 3600); assert.equal(x.mails.length, 0);
  await sendReminders(x.env, t + 3 * 3600 + 60); await sendReminders(x.env, t + 3 * 3600 + 120);
  assert.equal(x.mails.length, 1);
  assert.equal(x.mails[0].to, "a@x.test"); assert.match(x.mails[0].text, /Pusula Okuması × 2/); assert.match(x.mails[0].text, /\/tr\/checkout\//);
  x.raw.exec(`UPDATE cart_reminders SET sent_at = ${t}`);
  assert.equal((await post(x, "/cart/remind", { email: "a@x.test", lang: "tr", lines })).error.code, "ALREADY_SENT");
  x.raw.exec(`UPDATE cart_reminders SET asked_at = ${t - 8 * DAY}`);
  await forgetReminders(x.env);
  assert.equal((x.raw.prepare("SELECT COUNT(*) AS n FROM cart_reminders").get() as any).n, 0);
});

test("whoever has paid is not reminded, with the same address or another", async () => {
  const x = setup(), t = now();
  await post(x, "/cart/remind", { email: "a@x.test", lines });
  const { token } = await post(x, "/cart/remind", { email: "b@x.test", lines });
  x.raw.exec(`INSERT INTO orders (id, email, status, currency, total, usd_total, lines, paid_at, updated_at) VALUES ('pay_1', 'A@x.test', 'paid', 'usd', 5, 5, '[]', ${t + 60}, ${t})`);
  await post(x, "/cart/remind/done", { token });
  await sendReminders(x.env, t + 4 * 3600);
  assert.equal(x.mails.length, 0);
});
