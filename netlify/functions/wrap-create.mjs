// POST /api/wraps — persist a finished wrap in Netlify Database.
// CORE PRIMITIVE: Netlify Database (managed Postgres). The stored row powers
// the public share link (/ ?w=<slug>) and the view counter.
import { db, ensureTable, makeSlug } from "../../lib/db.mjs";
import { clampStats, cleanName } from "../../lib/narrative.mjs";

export const config = { path: "/api/wraps" };

export default async (req) => {
  if (req.method !== "POST") return Response.json({ error: "POST only" }, { status: 405 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }

  const name = cleanName(body.name);
  const stats = clampStats(body.stats);
  const narrative = body.narrative && typeof body.narrative === "object" ? body.narrative : {};
  const archetype = String(body.archetype || "").slice(0, 60) || null;

  // Keep the stored payload bounded and JSON-safe.
  const safeNarrative = JSON.parse(JSON.stringify(narrative).slice(0, 8000));

  try {
    await ensureTable();
    const database = db();
    for (let attempt = 0; attempt < 4; attempt++) {
      const slug = makeSlug();
      try {
        const [row] = await database.sql`
          INSERT INTO wraps (slug, name, stats, narrative, archetype)
          VALUES (${slug}, ${name}, ${JSON.stringify(stats)}, ${JSON.stringify(safeNarrative)}, ${archetype})
          RETURNING slug, created_at`;
        return Response.json({ slug: row.slug, createdAt: row.created_at });
      } catch (e) {
        if (attempt === 3) throw e; // slug collision is the only retryable case
      }
    }
  } catch (err) {
    console.error("wrap create failed:", err?.message || err);
    return Response.json({ error: "Sharing is warming up — your wrap works, but the share link could not be saved yet." }, { status: 503 });
  }
};
