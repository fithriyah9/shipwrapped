// GET /api/wraps/:slug — load a shared wrap from Netlify Database and count the view.
import { db, ensureTable } from "../../lib/db.mjs";

export const config = { path: "/api/wraps/:slug" };

export default async (req, context) => {
  if (req.method !== "GET") return Response.json({ error: "GET only" }, { status: 405 });
  const slug = String(context.params?.slug || "").slice(0, 40);
  if (!slug) return Response.json({ error: "Missing slug" }, { status: 400 });

  try {
    await ensureTable();
    const database = db();
    const [row] = await database.sql`
      UPDATE wraps SET views = views + 1
      WHERE slug = ${slug}
      RETURNING slug, name, stats, narrative, archetype, views, created_at`;
    if (!row) return Response.json({ error: "Wrap not found" }, { status: 404 });
    return Response.json(row);
  } catch (err) {
    console.error("wrap get failed:", err?.message || err);
    return Response.json({ error: "Could not load that wrap right now." }, { status: 503 });
  }
};
