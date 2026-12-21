-- 2026-12-21: a sale has a name, and is a percent or a flat amount off every reading (panel's İndirimler, D67).
-- SQLite cannot change a CHECK, so the table is made again with the rows copied over (no other table refers to it).
CREATE TABLE sales_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'percent' CHECK (type IN ('percent', 'flat')),
  amount REAL NOT NULL CHECK (amount > 0),   -- percent (1–90), or USD off each reading for 'flat'
  starts_at INTEGER NOT NULL,                -- Unix seconds
  ends_at INTEGER,                           -- last second (the panel sets it to the minute); NULL = until stopped
  created_at INTEGER NOT NULL,
  stopped_at INTEGER                         -- ended early from the panel
);
INSERT INTO sales_new (id, name, type, amount, starts_at, ends_at, created_at, stopped_at)
  SELECT id, CASE id WHEN 1 THEN 'Aralık indirimi' ELSE 'İndirim ' || id END, 'percent', percent, starts_at, ends_at, created_at, stopped_at
  FROM sales;
DROP TABLE sales;
ALTER TABLE sales_new RENAME TO sales;
CREATE INDEX sales_when ON sales (starts_at);
