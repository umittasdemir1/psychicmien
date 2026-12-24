-- 2026-12-24: the bell in the site's header (api/src/notes.ts): when the member last opened their notifications; newer
-- ones count as unread. The notifications themselves are read from what already exists (campaigns, orders, coupons).
ALTER TABLE users ADD COLUMN notes_seen_at INTEGER;
