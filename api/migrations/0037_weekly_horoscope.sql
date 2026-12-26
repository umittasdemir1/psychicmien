-- The weekly horoscope by email (#43): only for a member who turned it on (proof in consents, kind 'weekly').
-- `weekly_sent`: the Monday (YYYY-MM-DD) of the last one sent, so nobody gets a week twice.
ALTER TABLE users ADD COLUMN weekly INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN weekly_sent TEXT;
CREATE INDEX users_weekly ON users (weekly_sent) WHERE weekly = 1;
