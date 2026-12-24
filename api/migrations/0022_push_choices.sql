-- 2026-12-24: each kind of notification has its own switch (account → Contact preferences; a guest's in the notifications
-- window). `offers` stays as "any of the three", for counts.
ALTER TABLE push_subs ADD COLUMN sales INTEGER NOT NULL DEFAULT 1;
ALTER TABLE push_subs ADD COLUMN coupons INTEGER NOT NULL DEFAULT 1;
ALTER TABLE push_subs ADD COLUMN news INTEGER NOT NULL DEFAULT 1;    -- new readings, news, Wizy
ALTER TABLE push_subs ADD COLUMN orders INTEGER NOT NULL DEFAULT 1;  -- a member's own: reading ready, refund answered
UPDATE push_subs SET sales = offers, coupons = offers, news = offers;
