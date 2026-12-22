-- 2026-12-22: one newsletter list for everybody. Until now the footer form wrote only to subscribers and a member's switch
-- only to users.news, so the two could disagree. From here on subscribers holds every address that gets the newsletter,
-- members' too (its token is in their unsubscribe link), and users.news always says the same (api/src/news.ts setList).
-- An address confirmed in the footer turns its member's switch on, unless they turned it off after confirming.
UPDATE users SET news = 1 WHERE news = 0 AND EXISTS (
  SELECT 1 FROM subscribers s WHERE s.email = users.email AND s.status = 'on' AND NOT EXISTS (
    SELECT 1 FROM consents k WHERE k.user_id = users.id AND k.kind = 'news' AND k.granted = 0 AND k.at >= COALESCE(s.confirmed_at, 0)));
-- The members who said no go off the list; those who said yes come onto it.
DELETE FROM subscribers WHERE status = 'on' AND email IN (SELECT email FROM users WHERE news = 0);
INSERT INTO subscribers (email, lang, token, status, created_at, asked_at, confirmed_at)
  SELECT email, COALESCE(contact_lang, lang), lower(hex(randomblob(20))), 'on', unixepoch(), unixepoch(), unixepoch() FROM users WHERE news = 1
  ON CONFLICT (email) DO UPDATE SET status = 'on', confirmed_at = COALESCE(subscribers.confirmed_at, excluded.confirmed_at);
