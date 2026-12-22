-- 2026-12-22: when an order's readings were delivered (every reading emailed from the panel, panel decision D72).
-- The member's orders page then says "Delivered". NULL = not yet.
ALTER TABLE orders ADD COLUMN delivered_at INTEGER;
