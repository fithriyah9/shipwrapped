// POST /api/narrate — the AI heart of ShipWrapped.
//
// CORE PRIMITIVE: Netlify AI Gateway. The OpenAI SDK is instantiated with NO
// arguments — Netlify injects OPENAI_API_KEY + OPENAI_BASE_URL at runtime, so
// this call is routed (and metered) through the site's AI Gateway. No provider
// account, no stored key. If the gateway is not active yet (it activates
// after the first production deploy) we fall back to deterministic templates
// and say so in the response ("source": "template").
import OpenAI from "openai";
import { clampStats, cleanName, cleanWin, derived, templateNarrative } from "../../lib/narrative.mjs";

export const config = { path: "/api/narrate" };

// Best-effort in-memory rate limit (per warm instance).
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 12;
}

const SYSTEM = `You write the narration for "ShipWrapped", a joyful year-in-review for a software builder.
Return ONLY a JSON object with this exact shape:
{"captions":{"projects":"...","commits":"...","craft":"...","bugs":"...","lines":"...","fuel":"...","learning":"..."},"archetype":"...","archetypeWhy":"...","oneLiner":"..."}
Rules: warm, witty, specific to the numbers given; each caption 1-2 sentences, max 200 characters; archetype is a playful 2-4 word title (e.g. "The Midnight Deployer"); archetypeWhy one sentence; oneLiner is the whole year in one sentence, max 180 characters. No emojis. No markdown. English only.`;

export default async (req, context) => {
  if (req.method !== "POST") return Response.json({ error: "POST only" }, { status: 405 });
  const ip = context?.ip || "unknown";
  if (rateLimited(ip)) return Response.json({ error: "Slow down a moment — too many wraps at once." }, { status: 429 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }

  const name = cleanName(body.name);
  const stats = clampStats(body.stats);
  const win = cleanWin(body.winText);
  const fallback = templateNarrative(name, stats);

  // AI Gateway path — only when Netlify has injected the gateway credentials.
  if (process.env.OPENAI_BASE_URL && process.env.OPENAI_API_KEY) {
    try {
      const openai = new OpenAI(); // reads OPENAI_API_KEY + OPENAI_BASE_URL injected by Netlify AI Gateway
      const d = derived(stats);
      const userMsg = [
        `Builder name: ${name}`,
        `Year stats: ${JSON.stringify(stats)}`,
        `Derived: ${JSON.stringify(d)}`,
        win ? `Their own words for their biggest win: "${win}" (weave this into the "projects" caption or the oneLiner if it fits)` : "",
      ].filter(Boolean).join("\n");

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: userMsg },
        ],
        max_tokens: 700,
        temperature: 0.85,
      });

      const parsed = JSON.parse(completion.choices?.[0]?.message?.content || "{}");
      const captions = { ...fallback.captions };
      for (const k of Object.keys(captions)) {
        if (typeof parsed.captions?.[k] === "string" && parsed.captions[k].trim()) {
          captions[k] = parsed.captions[k].trim().slice(0, 320);
        }
      }
      return Response.json({
        source: "ai-gateway",
        model: "gpt-4o-mini via Netlify AI Gateway",
        captions,
        archetype: String(parsed.archetype || fallback.archetype).slice(0, 60),
        archetypeWhy: String(parsed.archetypeWhy || fallback.archetypeWhy).slice(0, 320),
        oneLiner: String(parsed.oneLiner || fallback.oneLiner).slice(0, 320),
      });
    } catch (err) {
      console.error("AI Gateway call failed, using templates:", err?.message || err);
    }
  }

  return Response.json({ source: "template", ...fallback });
};
