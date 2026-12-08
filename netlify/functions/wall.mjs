// GET /api/wall — community counter + latest public wraps (Netlify Database).
import { db, ensureTable } from "../../lib/db.mjs";

export const config = { path: "/api/wall" };

export default async () => {
  try {
    await ensureTable();
    const database = db();
    const [countRow] = await database.sql`SELECT COUNT(*)::int AS total FROM wraps`;
    const latest = await database.sql`
      SELECT slug, name, archetype, views, created_at
      FROM wraps ORDER BY created_at DESC LIMIT 6`;
    return Response.json({ total: countRow?.total ?? 0, latest });
  } catch (err) {
    console.error("wall failed:", err?.message || err);
    return Response.json({ total: null, latest: [] }, { status: 200 });
  }
};
