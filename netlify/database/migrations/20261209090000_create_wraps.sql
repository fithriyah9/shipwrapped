-- ShipWrapped: stored wraps (share links + view counts)
CREATE TABLE IF NOT EXISTS wraps (
  slug       TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  stats      JSONB NOT NULL,
  narrative  JSONB NOT NULL,
  archetype  TEXT,
  views      INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS wraps_created_at_idx ON wraps (created_at DESC);
