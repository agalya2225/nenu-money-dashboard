-- Money is stored as integer paise (1 rupee = 100 paise). Never use REAL for amounts.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  type     TEXT NOT NULL CHECK (type IN ('depository', 'credit_card')),
  currency TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id               INTEGER PRIMARY KEY,
  source           TEXT NOT NULL CHECK (source IN ('bank', 'card')),
  source_id        TEXT NOT NULL UNIQUE,
  account_id       TEXT NOT NULL REFERENCES accounts (id),
  posted_on        TEXT NOT NULL,
  posted_at        TEXT,
  description      TEXT NOT NULL,
  counterparty     TEXT,
  amount_minor     INTEGER NOT NULL CHECK (amount_minor >= 0),
  direction        TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  kind             TEXT NOT NULL CHECK (kind IN (
                     'income', 'expense', 'transfer', 'refund', 'fee'
                   )),
  category         TEXT NOT NULL,
  category_source  TEXT NOT NULL CHECK (category_source IN (
                     'rule', 'card_label', 'user'
                   )),
  import_warning   TEXT,
  raw_json         TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

-- User category edits live here so a re-import can rebuild transactions
-- without overwriting a correction.
CREATE TABLE IF NOT EXISTS category_overrides (
  source_id   TEXT PRIMARY KEY,
  category    TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS import_runs (
  id                 INTEGER PRIMARY KEY,
  started_at         TEXT NOT NULL,
  finished_at        TEXT,
  inserted           INTEGER NOT NULL DEFAULT 0,
  updated            INTEGER NOT NULL DEFAULT 0,
  skipped_duplicate  INTEGER NOT NULL DEFAULT 0,
  warnings_json      TEXT NOT NULL DEFAULT '[]'
);

-- Rows we did not insert as transactions (exact duplicates) plus any
-- record that needed a repair. Nothing from the files is dropped silently.
CREATE TABLE IF NOT EXISTS import_issues (
  id             INTEGER PRIMARY KEY,
  import_run_id  INTEGER REFERENCES import_runs (id),
  source         TEXT NOT NULL,
  source_id      TEXT,
  reason         TEXT NOT NULL,
  detail         TEXT,
  raw_json       TEXT NOT NULL,
  created_at     TEXT NOT NULL
);

INSERT OR IGNORE INTO accounts (id, name, type, currency) VALUES
  ('bank', 'Bank account', 'depository', 'INR'),
  ('card', 'Credit card', 'credit_card', 'INR');
