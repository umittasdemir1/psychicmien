// The weekly horoscope email (#43): only who asked for it, once a week, on Mondays, in their language and for their sign.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sendWeekly, weekNow } from "../src/weekly.ts";
import { SITE, U1, U2, world } from "./world.ts";

const at = (s: string) => Date.parse(s) / 1000;
const text = (w: string) => ({ title: `Baslik ${w}`, general: "genel", love: "ask", work: "is" });

test("its day: Monday 05:00 UTC to Tuesday 05:00 UTC", () => {
  assert.deepEqual(["2026-12-28T04:59:00Z", "2026-12-28T05:00:00Z", "2026-12-29T04:59:00Z", "2026-12-29T05:00:00Z", "2027-01-04T12:00:00Z"].map((d) => weekNow(at(d))), [null, "2026-12-28", "2026-12-28", null, "2027-01-04"]);
});

test("switched on by the member, sent once, stopped by its own link", async () => {
  const x = world(), tok = x.user(U1); x.user(U2); // both born on 1 January: Capricorn
  const monday = at("2026-12-28T06:00:00Z");
  let written = false;
  x.w.other = (url) => (url === `${SITE}/push/weekly-tr.json` ? Response.json(written ? { "2026-12-28": { capricorn: text("oglak"), leo: text("aslan") } } : {}) : null);
  await sendWeekly(x.env, monday); assert.equal(x.mails.length, 0);
  assert.equal((await x.call(tok, "POST", "/account/weekly", { on: true })).body.user.weekly, true);
  await sendWeekly(x.env, monday); assert.equal(x.mails.length, 0); // the texts are not there yet: tried again
  written = true;
  await sendWeekly(x.env, monday + 60); await sendWeekly(x.env, monday + 120);
  assert.deepEqual(x.mails.map((m) => [m.to, m.subject]), [["11@x.test", "Baslik oglak"]]);
  const link = x.mails[0].text.match(/https:\/\/api\.wizyclub\.com\/weekly\/leave\S+/)![0];
  const bad = await x.raw_run(new Request(link.replace(U1, U2))); assert.match(bad.headers.get("location")!, /s=bad/);
  const r = await x.raw_run(new Request(link, { method: "POST" })); assert.equal(r.status, 200);
  assert.match((await x.raw_run(new Request(link))).headers.get("location")!, /\/tr\/newsletter\/\?s=weekly/);
  assert.equal((x.raw.prepare("SELECT weekly FROM users WHERE id = ?").get(U1) as any).weekly, 0);
  assert.deepEqual(x.raw.prepare("SELECT granted FROM consents WHERE kind = 'weekly' ORDER BY id").all().map((c: any) => c.granted), [1, 0]);
});
