-- 2026-12-24: a panel notification at everybody's own clock (local = 1: send_at is the moment that clock shows in Türkiye),
-- the "last day" reminder of a sale or coupon, and how many the automatic ones reached.
ALTER TABLE push_campaigns ADD COLUMN local INTEGER NOT NULL DEFAULT 0;
ALTER TABLE push_campaigns ADD COLUMN auto TEXT;                     -- 'sale' | 'last': made by that switch, not by hand
-- how far a local one is, time zone by time zone; forgotten once it is out
CREATE TABLE push_zones (campaign INTEGER NOT NULL, tz TEXT NOT NULL, cursor INTEGER NOT NULL, done INTEGER NOT NULL, PRIMARY KEY (campaign, tz));
INSERT INTO push_auto (kind, is_on) VALUES ('last', 0);
-- the automatic ones that are no campaign (daily, ready, refund, coupon, last), by UTC day: counts only, of nobody in particular
CREATE TABLE push_counts (day TEXT NOT NULL, kind TEXT NOT NULL, sent INTEGER NOT NULL DEFAULT 0, opened INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind));
