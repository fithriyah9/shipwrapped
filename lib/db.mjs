// Netlify Database access for ShipWrapped.
// The database is provisioned automatically because @netlify/database is a
// project dependency; migrations in netlify/database/migrations/ create the
// schema on deploy. ensureTable() is a belt-and-braces no-op safety net.
import { getDatabase } from "@netlify/database";

let ensured = false;

export function db() {
  return getDatabase();
}

export async function ensureTable() {
  if (ensured) return;
  const database = getDatabase();
  await database.sql`CREATE TABLE IF NOT EXISTS wraps (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    stats JSONB NOT NULL,
    narrative JSONB NOT NULL,
    archetype TEXT,
    views INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  ensured = true;
}

const SLUG_WORDS = ["ship", "wrap", "year", "code", "build", "launch", "commit", "deploy", "spark", "forge"];

export function makeSlug() {
  const w = SLUG_WORDS[Math.floor(Math.random() * SLUG_WORDS.length)];
  const n = Math.random().toString(36).slice(2, 8);
  return `${w}-${n}`;
}
