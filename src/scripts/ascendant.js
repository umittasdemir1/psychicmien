// The rising sign (rising-sign.js): the point of the zodiac coming up over the eastern horizon at a moment and a place, by the
// usual formula of astronomy and astrology (tropical zodiac). No library, nothing sent anywhere.
const RAD = Math.PI / 180;
const turn = (deg) => ((deg % 360) + 360) % 360;

/** The ascendant in degrees of the zodiac (0 = the first of Aries). `utc`: milliseconds; latitude north and longitude east are positive. */
export function ascendant(utc, latitude, longitude) {
  const days = utc / 86400000 + 2440587.5 - 2451545, century = days / 36525;
  const sidereal = turn(280.46061837 + 360.98564736629 * days + 0.000387933 * century ** 2 + longitude) * RAD;
  const tilt = (23.4392911 - 0.0130042 * century) * RAD;
  return turn(Math.atan2(Math.cos(sidereal), -(Math.sin(sidereal) * Math.cos(tilt) + Math.tan(latitude * RAD) * Math.sin(tilt))) / RAD);
}

/** What the clock showed in a time zone at a moment, as if it were UTC. */
const parts = new Map();
function clock(utc, zone) {
  if (!parts.has(zone)) parts.set(zone, new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }));
  const p = Object.fromEntries(parts.get(zone).formatToParts(utc).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** The moment a clock in `zone` showed this time: the browser knows each zone's past summer times and changes. */
export function momentOf(year, month, day, hour, minute, zone) {
  const shown = Date.UTC(year, month - 1, day, hour, minute);
  let utc = shown;
  for (let i = 0; i < 3; i++) utc += shown - clock(utc, zone);
  return utc;
}
