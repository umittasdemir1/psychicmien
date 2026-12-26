-- A guest at checkout may ask for one email about the cart they leave (#73). `token` lets the thank-you page take the
-- request back when they pay with another address. Rows go a week after they were made (remind.ts).
CREATE TABLE cart_reminders (
  email TEXT PRIMARY KEY,
  lang TEXT NOT NULL,
  lines TEXT NOT NULL,                     -- JSON [{ id, qty }]: the readings only, never what was written for them
  token TEXT NOT NULL UNIQUE,
  asked_at INTEGER NOT NULL,
  sent_at INTEGER
);
