-- Where a sale came from (#72): "instagram", or "instagram|bio|spring" (source|medium|campaign, src/scripts/site/source.js),
-- "direct" when the visit named nothing. Null: a payment from before, or one without it.
ALTER TABLE orders ADD COLUMN source TEXT;
ALTER TABLE memberships ADD COLUMN source TEXT;
