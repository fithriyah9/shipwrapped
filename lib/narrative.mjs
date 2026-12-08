// Shared narrative logic for ShipWrapped.
// Used by the narrate function as the deterministic fallback when the
// Netlify AI Gateway is unreachable, and to sanity-clamp all user input.

export const STAT_FIELDS = [
  "projects", "commits", "prs", "deploys", "bugs",
  "loc", "coffee", "lateNights", "tools", "streak",
];

const CAPS = {
  projects: 100000, commits: 1000000, prs: 100000, deploys: 100000,
  bugs: 100000, loc: 100000, coffee: 100000, lateNights: 366,
  tools: 500, streak: 366,
};

export function clampStats(raw = {}) {
  const out = {};
  for (const f of STAT_FIELDS) {
    const n = Number(raw[f]);
    out[f] = Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), CAPS[f]) : 0;
  }
  return out;
}

export function cleanName(raw) {
  const s = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  return s || "Builder";
}

export function cleanWin(raw) {
  return String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
}

export function derived(stats) {
  const d = {};
  d.daysPerShip = stats.projects > 0 ? Math.max(1, Math.round(365 / stats.projects)) : null;
  d.commitsPerDay = stats.commits > 0 ? (stats.commits / 365).toFixed(1) : "0";
  d.coffeePerProject = stats.projects > 0 ? Math.round(stats.coffee / stats.projects) : stats.coffee;
  d.linesPerCommit = stats.commits > 0 ? Math.round((stats.loc * 1000) / stats.commits) : 0;
  d.bugsPerProject = stats.projects > 0 ? Math.round(stats.bugs / stats.projects) : stats.bugs;
  d.totalActions = stats.commits + stats.prs + stats.deploys + stats.bugs;
  return d;
}

const fmt = (n) => n.toLocaleString("en-US");

export function pickArchetype(stats) {
  const ranked = [
    ["deploys", "The Perpetual Launcher", "If it compiles, it ships — preferably before lunch. Your deploy button has seen things."],
    ["bugs", "The Bug Whisperer", "Bugs do not stand a chance. You hunted them down all year and the codebase is quieter for it."],
    ["commits", "The Commit Machine", "Small steps, every day. Your git history reads like a metronome set to 'progress'."],
    ["lateNights", "The Midnight Oil Baron", "Your best work happens when the world is asleep. The moon was your pair programmer."],
    ["tools", "The Eternal Explorer", "New framework? New tool? You tried it first and lived to tell the tale."],
    ["projects", "The Serial Shipper", "Idea to launched product, again and again. Starting is easy — you are the rare one who finishes."],
    ["streak", "The Unbroken Chain", "Day after day after day. Consistency like this is a superpower disguised as a habit."],
  ];
  let best = null;
  for (const [field, title, why] of ranked) {
    // Normalise roughly so a huge commits count doesn't always win.
    const scale = { deploys: 4, bugs: 3, commits: 0.02, lateNights: 6, tools: 40, projects: 60, streak: 5 }[field];
    const score = stats[field] * scale;
    if (!best || score > best.score) best = { field, title, why, score };
  }
  if (!best || best.score === 0) {
    return { title: "The Steady Builder", why: "Every expert was once a beginner who refused to stop. This was a year of showing up." };
  }
  return { title: best.title, why: best.why };
}

export function templateNarrative(name, stats) {
  const d = derived(stats);
  const captions = {
    projects: stats.projects > 0
      ? `A new project shipped every ${d.daysPerShip} days. Most people talk about building — you actually released ${fmt(stats.projects)} of them.`
      : "A year of planning, learning and loading the spring. 2027 will not know what hit it.",
    commits: stats.commits > 0
      ? `${fmt(stats.commits)} commits — about ${d.commitsPerDay} a day, weekends included in spirit. Your future self says thanks for the clear messages. Mostly.`
      : "Few commits, big intentions. The best git history is the one that starts tomorrow.",
    craft: `You merged ${fmt(stats.prs)} pull requests and hit deploy ${fmt(stats.deploys)} times. Code review survived you, and production barely noticed.`,
    bugs: stats.bugs > 0
      ? `${fmt(stats.bugs)} bugs squashed — roughly ${d.bugsPerProject} per project. Each one is a tiny villain defeated and a user who never knew.`
      : "Zero bugs squashed. Either your code is perfect, or the bugs are still out there, waiting. (It is the second one.)",
    lines: stats.loc > 0
      ? `Around ${fmt(stats.loc * 1000)} lines written — ${fmt(d.linesPerCommit)} lines per commit. Somewhere in there is the line you are proudest of. You know the one.`
      : "A minimalist year for lines of code. The best code is no code, as they say.",
    fuel: `${fmt(stats.coffee)} cups of coffee and ${fmt(stats.lateNights)} late nights powered this year. That is ${fmt(d.coffeePerProject)} cups per project — a completely sustainable ratio, probably.`,
    learning: `You picked up ${fmt(stats.tools)} new tools and kept a ${fmt(stats.streak)}-day streak alive. Curiosity compounded daily beats motivation every time.`,
  };
  const arch = pickArchetype(stats);
  const oneLiner = `${name}'s 2026: ${fmt(stats.projects)} projects shipped, ${fmt(stats.commits)} commits pushed, ${fmt(stats.bugs)} bugs defeated — a year of building in public and finishing what was started.`;
  return { captions, archetype: arch.title, archetypeWhy: arch.why, oneLiner };
}
