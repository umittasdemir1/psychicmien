-- 2026-12-20: the watchlist is gone (user's choice); its readings join the member's favorites, and the price kept for
-- it (usd) is no longer needed.
INSERT OR IGNORE INTO member_items (user_id, kind, listing_id, added_at)
  SELECT user_id, 'fav', listing_id, added_at FROM member_items WHERE kind = 'watch';
DELETE FROM member_items WHERE kind = 'watch';
ALTER TABLE member_items DROP COLUMN usd;
