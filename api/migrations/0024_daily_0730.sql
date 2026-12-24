-- 2026-12-24: the daily horoscope goes out at 07:30 where the visitor lives, not at 09:00 (user's choice).
UPDATE push_subs SET next_daily = next_daily - 5400 WHERE next_daily > unixepoch() + 5400;
