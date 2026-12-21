-- 2026-12-21: an acceptance is kept as a signed document. With each one: who accepted (the name), from where (the IP
-- address and its approximate place) and on what (the browser's user agent); text_version also names the sentence
-- beside the box ("checkout/tr/0123abcd"). The texts and sentences themselves, as the site served them, are kept once
-- each in legal_texts, by version, and never changed.
ALTER TABLE consents ADD COLUMN name TEXT;
ALTER TABLE consents ADD COLUMN ip TEXT;
ALTER TABLE consents ADD COLUMN place TEXT;
ALTER TABLE consents ADD COLUMN device TEXT;
CREATE TABLE legal_texts (
  v TEXT PRIMARY KEY,                      -- "terms/tr/2026-12-18" or "checkout/tr/0123abcd"
  title TEXT,                              -- a page's title (a sentence has none)
  body TEXT NOT NULL,                      -- a page's HTML, or the sentence as plain text
  at INTEGER NOT NULL                      -- when it was first kept
);
