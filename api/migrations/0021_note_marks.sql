-- 2026-12-24: what a member did with one notification in the bell's list (api/src/notes.ts): deleted it ('hidden') or
-- marked it as unread again ('unread'). `note` is its id there: c{campaign}, ready:{order}, refund:{order}, coupon:{coupon}.
-- Forgotten after 31 days, as the list goes back 30.
CREATE TABLE note_marks (
  user_id TEXT NOT NULL,
  note TEXT NOT NULL,
  mark TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, note)
);
CREATE INDEX note_marks_at ON note_marks (at);
