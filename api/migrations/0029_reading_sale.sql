-- 2026-12-25: a sale may be on one reading only (PLAN #28; panel's İndirimler ve kuponlar, D86).
-- NULL: every reading, as before. At a time one sale for the shop and one for each reading; where both are on, the
-- reading sells at the lower of the two prices (saleOn() in the site's src/config/site.ts).
ALTER TABLE sales ADD COLUMN product_id INTEGER;
