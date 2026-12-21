-- 2026-12-21: Sales & discounts, managed in the panel's WizyClub mode ("İndirimler ve kuponlar", panel decision D67).

-- The shop-wide sale: the one place the site's discount is set (it used to be SALE in src/config/site.ts).
-- Every price on the site shows the full price struck through and the sale price beside it; the Whop plans are priced
-- at the sale price (scripts/sync-whop.ts). At most one sale covers a moment; one may be scheduled ahead.
CREATE TABLE sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 90),
  starts_at INTEGER NOT NULL,              -- Unix seconds
  ends_at INTEGER,                         -- last moment (Türkiye 23:59:59 of the last day); NULL = until stopped
  created_at INTEGER NOT NULL,
  stopped_at INTEGER                       -- ended early from the panel
);
CREATE INDEX sales_when ON sales (starts_at);

-- A coupon campaign: the offer and who gets it. Public: one shared code (marketing, links). Members: a unique
-- single-use code for each member of a group (cart, favourites, come back, welcome, birthday, thanks, apology), as
-- Whop codes cannot be tied to one buyer; each code is a row in `coupons` with campaign_id, given in member_coupons.
CREATE TABLE campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  purpose TEXT NOT NULL,                   -- 'marketing' | 'cart' | 'favorite' | 'winback' | 'welcome' | 'birthday' | 'thanks' | 'apology' | 'other'
  type TEXT NOT NULL,                      -- 'percent' | 'flat'
  amount REAL NOT NULL,                    -- percent, or USD for flat
  listing_id INTEGER,                      -- only this reading; NULL = the whole cart
  audience TEXT NOT NULL,                  -- 'public' | 'members'
  segment TEXT,                            -- members: 'all' | 'cart' | 'favorite' | 'never' | 'buyers' | 'lapsed' | 'birthday' | 'news' | 'emails'
  code TEXT,                               -- public: the shared code (upper-case); members: the prefix of each code
  stock INTEGER,                           -- public: how many uses in all; NULL = no limit
  once INTEGER NOT NULL DEFAULT 1,         -- one use per buyer
  new_only INTEGER NOT NULL DEFAULT 0,     -- only buyers who never paid before (Whop's rule)
  expires_at INTEGER,                      -- public: last moment; NULL = no end
  valid_days INTEGER,                      -- members: each code lasts this many days from when it is given
  created_at INTEGER NOT NULL,
  archived_at INTEGER                      -- ended: its codes are archived in Whop
);

ALTER TABLE coupons ADD COLUMN campaign_id INTEGER REFERENCES campaigns(id);
CREATE INDEX coupons_campaign ON coupons (campaign_id);

-- The sale running when this moved here (SALE in src/config/site.ts: 20 % until 2026-12-31, Türkiye time).
INSERT INTO sales (percent, starts_at, ends_at, created_at) VALUES (20, 1796072400, 1798750799, 1796072400);
