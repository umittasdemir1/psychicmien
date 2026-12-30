-- A member who is a partner (#87): their Whop username, so the share button adds their link on any device. NULL: not one, or switched off in the account.
ALTER TABLE users ADD COLUMN partner TEXT;
