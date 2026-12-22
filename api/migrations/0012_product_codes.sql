-- 2026-12-22: the readings' own codes (user's choice). A reading was known by the Etsy listing id it was imported with;
-- it is now known by WizyClub's own code, made from the reading's SKU: SKU "WZ110008" = "WZ" + topic digit + method
-- digit + four-digit number in that family (the Etsy shop's scheme, panel repo docs/sku-kilavuzu.md, with WizyClub's
-- own prefix), and the code is the SKU without its prefix: 110008. The imported readings keep their Etsy SKU's digits
-- (PM110008 → WZ110008). Pages, carts, favourites, orders, coupons and Whop all use the code. The Etsy listing id stays
-- only in products.etsy_listing_id, to tie Etsy's reviews to the reading; nothing shows it.

-- Every id a reading had before its code, for ever: an old Whop payment's metadata, an old link or a guest's saved
-- cart still finds its reading (api/src/webhook.ts, scripts/sync-products.ts → the site).
CREATE TABLE product_old_ids (
  old_id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL
);
INSERT INTO product_old_ids (old_id, product_id) VALUES
  (1453461061, 310012), (1721177255, 320013), (1626512921, 120011), (1629513340, 330003), (1617656500, 510003),
  (1639419143, 120010), (1626508165, 120012), (1626516439, 210003), (1845036294, 320010), (1627572572, 310003),
  (1643678857, 110010), (1612343034, 610004), (1723159603, 120009), (1722225875, 320003), (1708044712, 440001),
  (1689911258, 310002), (1605397830, 410003), (1631778483, 110009), (1646412718, 110008), (1721159887, 110006),
  (4639293010, 440002), (4630088360, 320015), (4630072217, 320014), (1714601686, 120005), (1708950162, 110003),
  (1728787707, 220002);

-- The texts and pictures point at products(id); the checks wait until the end of the migration.
PRAGMA defer_foreign_keys = on;

UPDATE products SET id = (SELECT product_id FROM product_old_ids WHERE old_id = products.id)
  WHERE id IN (SELECT old_id FROM product_old_ids);
UPDATE product_texts SET product_id = (SELECT product_id FROM product_old_ids WHERE old_id = product_texts.product_id)
  WHERE product_id IN (SELECT old_id FROM product_old_ids);
UPDATE product_images SET product_id = (SELECT product_id FROM product_old_ids WHERE old_id = product_images.product_id)
  WHERE product_id IN (SELECT old_id FROM product_old_ids);

-- The SKU, always the code with WizyClub's prefix: never stored apart, so the two cannot drift.
ALTER TABLE products ADD COLUMN sku TEXT GENERATED ALWAYS AS ('WZ' || id) VIRTUAL;

-- A reading is a product now, everywhere: the columns that held its Etsy listing id are renamed and given its code.
ALTER TABLE member_items RENAME COLUMN listing_id TO product_id;
ALTER TABLE cart_lines RENAME COLUMN listing_id TO product_id;
ALTER TABLE coupons RENAME COLUMN listing_id TO product_id;
ALTER TABLE campaigns RENAME COLUMN listing_id TO product_id;

UPDATE member_items SET product_id = (SELECT product_id FROM product_old_ids WHERE old_id = member_items.product_id)
  WHERE product_id IN (SELECT old_id FROM product_old_ids);
UPDATE cart_lines SET product_id = (SELECT product_id FROM product_old_ids WHERE old_id = cart_lines.product_id)
  WHERE product_id IN (SELECT old_id FROM product_old_ids);
UPDATE coupons SET product_id = (SELECT product_id FROM product_old_ids WHERE old_id = coupons.product_id)
  WHERE product_id IN (SELECT old_id FROM product_old_ids);
UPDATE campaigns SET product_id = (SELECT product_id FROM product_old_ids WHERE old_id = campaigns.product_id)
  WHERE product_id IN (SELECT old_id FROM product_old_ids);

-- An order's lines: JSON [{ "id": product code, "qty": n }], in their order (orders.details follows it).
UPDATE orders SET lines = (
  SELECT json_group_array(json_object('id', COALESCE(m.product_id, j.value ->> 'id'), 'qty', j.value ->> 'qty'))
  FROM (SELECT key, value FROM json_each(orders.lines) ORDER BY key) j
  LEFT JOIN product_old_ids m ON m.old_id = j.value ->> 'id'
);
