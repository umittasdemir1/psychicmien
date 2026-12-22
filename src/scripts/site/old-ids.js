// Until 2026-12-22 a reading was known by the Etsy listing id it was imported with; it now has its own code
// (api/migrations/0012_product_codes.sql, the same pairs). A guest's cart, favourites and recent searches kept in this
// browser are moved to the codes once, before anything reads them (imported first by saved.js). A member's live in
// the account, which the migration moved.
const CODE = {
  1453461061:310012, 1721177255:320013, 1626512921:120011, 1629513340:330003, 1617656500:510003, 1639419143:120010,
  1626508165:120012, 1626516439:210003, 1845036294:320010, 1627572572:310003, 1643678857:110010, 1612343034:610004,
  1723159603:120009, 1722225875:320003, 1708044712:440001, 1689911258:310002, 1605397830:410003, 1631778483:110009,
  1646412718:110008, 1721159887:110006, 4639293010:440002, 4630088360:320015, 4630072217:320014, 1714601686:120005,
  1708950162:110003, 1728787707:220002,
};
const KEYS = { cart: "wizy.cart", fav: "wizy.saved.fav", recent: "wizy.recent" };
const DONE = "wizy.codes";

try {
  if (!localStorage.getItem(DONE)) {
    const code = (id) => CODE[id] ?? id;
    for (const key of Object.values(KEYS)) {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      if (!Array.isArray(v)) continue;
      const next = v.map((it) => (it && typeof it === "object" ? { ...it, id: code(it.id) } : code(it)));
      localStorage.setItem(key, JSON.stringify(next));
    }
    localStorage.setItem(DONE, "1");
  }
} catch { /* private window */ }
