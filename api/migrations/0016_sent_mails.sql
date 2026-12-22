-- 2026-12-22: every email about an order (to the buyer and to orders@wizyclub.com) is sent once: its key is written
-- first, and only the writer that made the row sends. Whop delivers each event at least once, and a panel tap can
-- come twice. Keys: "<kind>:<order>[:<more>]", e.g. "order:pay_…", "refund:pay_…:12.5", "dispute:dspt_…:created".
CREATE TABLE sent_mails (
  key TEXT PRIMARY KEY,
  sent_at INTEGER NOT NULL
);
