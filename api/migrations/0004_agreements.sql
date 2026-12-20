-- 2026-12-20: what a member or buyer accepted is kept as proof, in consents (as the newsletter): kind 'terms' (terms of
-- service and privacy policy, at sign-up or later), kind 'order' (terms, refund and delivery policies, ticked before
-- paying; ref = the payment). text_version names each text: "terms/tr/2026-12-18 privacy/tr/2026-12-20".
ALTER TABLE consents ADD COLUMN ref TEXT;
CREATE UNIQUE INDEX consents_ref ON consents (kind, ref) WHERE ref IS NOT NULL;
-- When the member last accepted the terms and privacy policy (NULL: never on record; the site asks once).
ALTER TABLE users ADD COLUMN terms_at INTEGER;
