-- 2026-12-22: no tie to Etsy any more (user's choice). The shop's reviews were read from Etsy's API one last time and
-- kept here for good, with each buyer's short name; the site never calls Etsy again. Later the site's own reviews
-- (source 'site') join them in the same table. scripts/sync-products.ts writes them to src/data/shop/reviews.json.
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER,                      -- the reading's code; NULL for a reading that is not on the site
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text TEXT NOT NULL DEFAULT '',           -- may be empty: a rating without words still counts in the average
  name TEXT,                               -- the buyer's first name and last initial ("Sarah M."), or NULL
  date TEXT NOT NULL,                      -- yyyy-mm-dd
  source TEXT NOT NULL CHECK (source IN ('etsy', 'site')),
  hidden INTEGER NOT NULL DEFAULT 0,       -- 1: kept but not shown, nor counted
  created_at INTEGER NOT NULL              -- Unix seconds
);
CREATE INDEX reviews_product ON reviews (product_id, date);

-- The reviews were the last thing tied to Etsy listings: the readings no longer name their Etsy listing.
-- (product_old_ids keeps the ids they had, which were those listing ids, so old links still find them.)
ALTER TABLE products DROP COLUMN etsy_listing_id;
ALTER TABLE products DROP COLUMN etsy_url;
