-- The morning horoscope notification is suspended (user's choice, 2026-12-30; HOROSCOPE_PUSH in src/config/site.ts). Who had it on is kept.
UPDATE push_auto SET is_on = 0 WHERE kind = 'daily';
