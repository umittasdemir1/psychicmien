-- A finished coupon campaign taken off the panel's list by the owner (its trash button). The row, its codes and the orders
-- that used them stay, so past sales still say which coupon they had.
ALTER TABLE campaigns ADD COLUMN hidden_at INTEGER;
