/**
 * Checks src/scripts/ascendant.js: births whose charts are published, and against the sky itself (the point found must lie on the
 * horizon, in the east). Run: node scripts/check-ascendant.mjs
 */
import { ascendant, momentOf } from "../src/scripts/ascendant.js";
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const RAD = Math.PI / 180;
let bad = 0;
const say = (ok, line) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", line); };

// [who, year, month, day, hour, minute, zone, latitude, longitude, published ascendant]
for (const [who, y, mo, d, h, mi, zone, lat, lon, sign, deg] of [
  ["Barack Obama, Honolulu", 1961, 8, 4, 19, 24, "Pacific/Honolulu", 21.307, -157.858, "Aquarius", 18.05],
  ["Princess Diana, Sandringham", 1961, 7, 1, 19, 45, "Europe/London", 52.833, 0.5, "Sagittarius", 18.4],
  ["Queen Elizabeth II, London", 1926, 4, 21, 2, 40, "Europe/London", 51.5, -0.167, "Capricorn", 21.4],
]) {
  const a = ascendant(momentOf(y, mo, d, h, mi, zone), lat, lon), s = SIGNS[Math.floor(a / 30)];
  say(s === sign && Math.abs((a % 30) - deg) < 0.5, `${who}: ${(a % 30).toFixed(2)} ${s} (published ${deg} ${sign})`);
}

let worst = 0, west = 0, n = 0;
for (let i = 0; i < 20000; i++) {
  const utc = Date.UTC(1930, 0, 1) + ((i * 7919 * 3607) % 3.1e9) * 1000, lat = ((i * 37) % 1300) / 10 - 65, lon = ((i * 53) % 3600) / 10 - 180;
  const c = (utc / 86400000 + 2440587.5 - 2451545) / 36525, tilt = (23.4392911 - 0.0130042 * c) * RAD, L = ascendant(utc, lat, lon) * RAD;
  const ra = Math.atan2(Math.sin(L) * Math.cos(tilt), Math.cos(L)), dec = Math.asin(Math.sin(L) * Math.sin(tilt));
  const angle = (280.46061837 + 360.98564736629 * c * 36525 + lon) * RAD - ra;
  worst = Math.max(worst, Math.abs(Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(angle)) / RAD));
  if (Math.sin(angle) > 0) west++; // past the meridian: setting, not rising
  n++;
}
say(worst < 0.01 && !west, `${n} skies: at most ${worst.toFixed(5)}° off the horizon, ${west} in the west`);
process.exit(bad ? 1 : 0);
