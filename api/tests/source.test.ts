// Where a visit came from, as the site reads it (src/scripts/site/source.js).
import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error: browser code, without types
import { sourceOf } from "../../src/scripts/site/source.js";

test("the link's own words first, then the site before it; our own pages, sign-ins and payments name nothing", () => {
  const at = "https://wizyclub.com/tr/";
  for (const [href, referrer, want] of [
    [`${at}?utm_source=Bulten&utm_medium=email&utm_campaign=Ocak`, "https://www.google.com/", "bulten|email|ocak"],
    [`${at}?utm_source=instagram`, "", "instagram"], [`${at}?utm_source=ig&utm_campaign=<b>x</b>`, "", "ig||bxb"],
    [`${at}?utm_source=chatgpt.com`, "", "chatgpt"], [at, "https://l.instagram.com/", "instagram"], [at, "https://www.google.com.tr/", "google"],
    [at, "https://accounts.google.com/", null], [at, "https://mail.google.com/", "email"], [at, "https://www.example.org/x", "example.org"],
    [`${at}?fbclid=1`, "", "facebook"], [at, "https://wizyclub.com/en/", null], [at, "", null],
  ] as const) assert.equal(sourceOf(href, referrer), want, `${href} < ${referrer}`);
});
