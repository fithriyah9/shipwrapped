# ShipWrapped 🎁

**Your year of building, unwrapped.** Enter your 2026 numbers — projects shipped,
commits, deploys, bugs, coffee — and ShipWrapped turns them into a swipeable
story of your year, with a builder archetype and a one-sentence summary.
Save any card as a 1080×1920 PNG, or store the whole wrap behind a share link.

Built for **Netlify Unwrapped — Track 2 (Year in Review)**. All code created
on/after 9 Dec 2026.

## How the featured Netlify primitives power it

- **Netlify AI Gateway (core)** — `netlify/functions/narrate.mjs` instantiates
  the OpenAI SDK with no arguments; Netlify injects `OPENAI_API_KEY` /
  `OPENAI_BASE_URL` at runtime, so every card caption, the archetype and the
  one-liner are written live by a model routed through the site's AI Gateway.
  No provider account, no stored API key. (Activates after the first
  production deploy; before that the function returns clearly-labelled
  template narration so the app never breaks.)
- **Netlify Database (core)** — `netlify/functions/wrap-create.mjs`,
  `wrap-get.mjs` and `wall.mjs` store wraps in managed Postgres
  (`@netlify/database`), powering public share links (`/?w=<slug>`), a live
  view counter on every shared wrap, and the community wall + "builders
  unwrapped" counter on the home page. Schema lives in
  `netlify/database/migrations/` and is applied automatically on deploy.

## Run locally

```bash
npm install
npx netlify dev   # serves the site + functions (AI Gateway needs one production deploy first)
```

## Layout

- `public/` — static frontend (no build step)
- `netlify/functions/` — narrate / wrap-create / wrap-get / wall
- `netlify/database/migrations/` — Postgres schema
- `lib/` — shared narrative + database helpers
