-- 2026-12-22: WizyClub's own catalogue (panel's WizyClub mode → Ürünler; decision D66). The site's readings used to be
-- the Etsy shop's listings (scripts/sync-etsy.ts); they now live here, fully separate from Etsy, and are edited in the
-- panel. The sync job (scripts/sync-products.ts) writes them to src/data/shop/products.json for the static build, and
-- the Whop plans are priced from that file. Only the reviews still come from Etsy.

-- A reading sold on the site. Imported readings keep their Etsy listing id as id, so pages (/readings/{id}), carts,
-- favourites, orders and Whop plans stay as they were; new ones get the next id.
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('active', 'draft', 'archived')), -- only 'active' is on the site
  price_cents INTEGER NOT NULL CHECK (price_cents >= 100),  -- full price in US cents, before the shop-wide sale
  position INTEGER NOT NULL DEFAULT 0,     -- order on the site (most popular first), lowest first
  categories TEXT NOT NULL DEFAULT '[]',   -- JSON array of reading types (src/lib/etsy.ts CATEGORIES); [] = found from the name
  tags TEXT NOT NULL DEFAULT '[]',         -- JSON array of search words
  etsy_listing_id INTEGER,                 -- the same reading on Etsy (its reviews; the page's Etsy link), or NULL
  etsy_url TEXT,
  created_at INTEGER NOT NULL,             -- Unix seconds
  updated_at INTEGER NOT NULL
);
CREATE INDEX products_order ON products (status, position);

-- A reading's words in one language. English is written in the panel; the other languages are translated from it by
-- the sync job (or written in the panel). source_hash: the hash of the English text a translation was made from, so a
-- translation is made again only when the English changed; a translation edited by hand takes the current one.
CREATE TABLE product_texts (
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'es', 'tr', 'ar', 'ru')),
  name TEXT NOT NULL,                      -- "Love Tarot Reading"
  detail TEXT,                             -- the line under the name ("Soulmate, Twin Flame and Relationship Guidance")
  description TEXT NOT NULL,
  source_hash TEXT,                        -- NULL for English
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (product_id, lang)
);

-- A reading's pictures, in order (the first is the cover). url: where it is served now (Etsy's image server for the
-- imported ones until they move to WizyClub's own storage); r2_key: the picture in WizyClub's R2 bucket, once there.
CREATE TABLE product_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  url TEXT NOT NULL,
  r2_key TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX product_images_product ON product_images (product_id, position);
