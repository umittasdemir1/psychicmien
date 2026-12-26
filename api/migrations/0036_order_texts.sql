-- The readings a member was sent, to open again on their order's page (#42): written by the panel as it emails them,
-- only for an order of a member, and deleted 30 days later (privacy policy). `item`: its place in orders.lines.
CREATE TABLE order_texts (
  order_id TEXT NOT NULL,
  item INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  lang TEXT NOT NULL,
  text TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (order_id, item)
);
CREATE INDEX order_texts_user ON order_texts (user_id);
