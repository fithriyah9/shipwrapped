// ShipWrapped — client app.
// Flow: enter stats → POST /api/narrate (Netlify AI Gateway writes the story)
// → swipeable cards → optional POST /api/wraps (Netlify Database share link).

const $ = (s) => document.querySelector(s);
const fmt = (n) => Number(n || 0).toLocaleString("en-US");

const PERSONAS = [
  {
    name: "Maya the Maker", winText: "Launched my first paid product in March",
    stats: { projects: 14, commits: 2210, prs: 305, deploys: 428, bugs: 167, loc: 132, coffee: 512, lateNights: 44, tools: 11, streak: 63 },
  },
  {
    name: "Diego, OSS Maintainer", winText: "My library crossed 10k stars",
    stats: { projects: 6, commits: 3120, prs: 890, deploys: 96, bugs: 402, loc: 88, coffee: 365, lateNights: 21, tools: 6, streak: 112 },
  },
  {
    name: "Sari Ships Daily", winText: "Rebuilt our whole checkout flow without downtime",
    stats: { projects: 23, commits: 1640, prs: 240, deploys: 615, bugs: 98, loc: 74, coffee: 289, lateNights: 57, tools: 14, streak: 29 },
  },
];

let state = { name: "", stats: null, narrative: null, cards: [], idx: 0, shared: false, views: null };

function derived(s) {
  return {
    daysPerShip: s.projects > 0 ? Math.max(1, Math.round(365 / s.projects)) : null,
    commitsPerDay: s.commits > 0 ? (s.commits / 365).toFixed(1) : "0",
    coffeePerProject: s.projects > 0 ? Math.round(s.coffee / s.projects) : s.coffee,
    linesPerCommit: s.commits > 0 ? Math.round((s.loc * 1000) / s.commits) : 0,
    bugsPerProject: s.projects > 0 ? Math.round(s.bugs / s.projects) : s.bugs,
  };
}

function buildCards(name, s, n) {
  const d = derived(s);
  const c = n.captions || {};
  return [
    { theme: "violet", kicker: "ShipWrapped · 2026", big: name, bigSmall: true, label: "This was your year of building.", caption: "Swipe through the highlights — every number below is yours.", extra: "" },
    { theme: "sunset", kicker: "Projects shipped", big: fmt(s.projects), label: s.projects > 0 ? `One launch every ${d.daysPerShip} days` : "The launch year is coming", caption: c.projects || "", extra: "" },
    { theme: "ocean", kicker: "Commits pushed", big: fmt(s.commits), label: `≈ ${d.commitsPerDay} commits a day`, caption: c.commits || "", extra: "" },
    { theme: "violet", kicker: "Merged & deployed", big: `${fmt(s.deploys)}`, label: `deploys · ${fmt(s.prs)} pull requests merged`, caption: c.craft || "", extra: "" },
    { theme: "sunset", kicker: "Bugs squashed", big: fmt(s.bugs), label: `≈ ${fmt(d.bugsPerProject)} bugs per project`, caption: c.bugs || "", extra: "" },
    { theme: "ocean", kicker: "Lines of code", big: `${fmt(s.loc)}k`, label: `${fmt(s.loc * 1000)} lines · ${fmt(d.linesPerCommit)} per commit`, caption: c.lines || "", extra: "" },
    { theme: "gold", kicker: "The fuel report", big: fmt(s.coffee), label: `cups of coffee · ${fmt(s.lateNights)} late nights`, caption: c.fuel || "", extra: `${fmt(d.coffeePerProject)} cups per project shipped` },
    { theme: "violet", kicker: "Always learning", big: fmt(s.tools), label: `new tools · ${fmt(s.streak)}-day longest streak`, caption: c.learning || "", extra: "" },
    { theme: "gold", kicker: "Your builder archetype", big: n.archetype || "The Steady Builder", bigSmall: true, label: "Certified by the year itself", caption: n.archetypeWhy || "", extra: "✦ ✦ ✦" },
    { theme: "sunset", kicker: "Your year in one sentence", big: "“”", label: "", caption: n.oneLiner || "", extra: "Share this wrap with the button below — or save any card as a PNG." },
  ];
}

function renderCard() {
  const card = state.cards[state.idx];
  const el = $("#wcard");
  el.dataset.theme = card.theme;
  // restart animation
  el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  $("#c-kicker").textContent = card.kicker;
  const big = $("#c-big");
  big.textContent = card.big;
  big.classList.toggle("small", !!card.bigSmall || card.big.length > 12);
  $("#c-label").textContent = card.label;
  $("#c-caption").textContent = card.caption;
  $("#c-extra").textContent = card.extra || "";
  $("#dots").innerHTML = state.cards.map((_, i) => `<span class="dot${i === state.idx ? " on" : ""}"></span>`).join("");
  $("#prevBtn").disabled = state.idx === 0;
  $("#nextBtn").disabled = state.idx === state.cards.length - 1;
  const vb = $("#viewsBadge");
  if (state.shared && state.views != null) { vb.hidden = false; vb.textContent = `👁 ${fmt(state.views)} views`; }
}

function go(delta) {
  const next = Math.min(state.cards.length - 1, Math.max(0, state.idx + delta));
  if (next !== state.idx) { state.idx = next; renderCard(); }
}

function showStory() {
  $("#view-build").hidden = true;
  $("#view-story").hidden = false;
  state.idx = 0;
  renderCard();
  $("#stage").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function narrate(name, stats, winText) {
  const res = await fetch("/api/narrate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, stats, winText }),
  });
  if (!res.ok) throw new Error("Narration failed");
  return res.json();
}

function startWrap(name, stats, narrative) {
  state.name = name;
  state.stats = stats;
  state.narrative = narrative;
  state.cards = buildCards(name, stats, narrative);
  state.shared = false;
  const badge = $("#aiBadge");
  badge.hidden = false;
  badge.textContent = narrative.source === "ai-gateway"
    ? "✍️ Narration written live by the Netlify AI Gateway"
    : "✍️ Narration by ShipWrapped's story engine";
  $("#shareBox").hidden = false;
  $("#shareLink").hidden = true;
  $("#shareNote").textContent = "";
  showStory();
}

/* ---------- PNG export (1080×1920) ---------- */
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return Math.min(lines.length, maxLines);
}

function exportPNG() {
  const card = state.cards[state.idx];
  const W = 1080, H = 1920;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  const palettes = {
    violet: ["#37245e", "#170f33"], sunset: ["#4a2340", "#1d1030"],
    ocean: ["#0d3a4a", "#0a1a33"], gold: ["#4a3410", "#241806"],
  };
  const [c1, c2] = palettes[card.theme] || palettes.violet;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";

  ctx.fillStyle = "#ffb84d";
  ctx.font = "700 40px system-ui, sans-serif";
  ctx.fillText(card.kicker.toUpperCase(), W / 2, 420);

  ctx.fillStyle = "#f2f4ff";
  const bigSize = card.bigSmall || card.big.length > 10 ? 110 : 190;
  ctx.font = `800 ${bigSize}px system-ui, sans-serif`;
  const bigLines = wrapText(ctx, card.big, W / 2, 700, W - 160, bigSize * 1.05, 3);

  ctx.font = "600 52px system-ui, sans-serif";
  ctx.fillStyle = "#f2f4ff";
  wrapText(ctx, card.label, W / 2, 700 + bigLines * bigSize * 1.05 + 60, W - 180, 64, 3);

  ctx.font = "44px system-ui, sans-serif";
  ctx.fillStyle = "#c6cbe8";
  wrapText(ctx, card.caption, W / 2, 700 + bigLines * bigSize * 1.05 + 220, W - 200, 62, 8);

  ctx.fillStyle = "rgba(242,244,255,.5)";
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillText("S H I P W R A P P E D · 2 0 2 6", W / 2, H - 110);

  const a = document.createElement("a");
  a.download = `shipwrapped-card-${state.idx + 1}.png`;
  a.href = cv.toDataURL("image/png");
  a.click();
}

/* ---------- Events ---------- */
function readForm() {
  const num = (id) => Math.max(0, Math.floor(Number(document.getElementById(id).value) || 0));
  return {
    name: document.getElementById("f-name").value.trim(),
    winText: document.getElementById("f-win").value.trim(),
    stats: {
      projects: num("f-projects"), commits: num("f-commits"), prs: num("f-prs"),
      deploys: num("f-deploys"), bugs: num("f-bugs"), loc: num("f-loc"),
      coffee: num("f-coffee"), lateNights: num("f-lateNights"),
      tools: num("f-tools"), streak: num("f-streak"),
    },
  };
}

$("#wrapForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { name, stats, winText } = readForm();
  const err = $("#formError");
  if (!name) { err.hidden = false; err.textContent = "Give us a name to put on the wrap."; return; }
  if (Object.values(stats).every((v) => v === 0)) {
    err.hidden = false; err.textContent = "Add at least one number — even one project deserves a wrap.";
    return;
  }
  err.hidden = true;
  const btn = $("#generateBtn");
  btn.disabled = true; btn.textContent = "Unwrapping… ✨";
  try {
    const narrative = await narrate(name, stats, winText);
    startWrap(name, stats, narrative);
  } catch {
    err.hidden = false;
    err.textContent = "The wrapping machine hiccuped — please try again in a moment.";
  } finally {
    btn.disabled = false; btn.textContent = "Unwrap my year ✨";
  }
});

const personaRow = $("#personaRow");
PERSONAS.forEach((p) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "persona"; b.textContent = `🎁 ${p.name}`;
  b.addEventListener("click", async () => {
    b.disabled = true;
    try { startWrap(p.name, p.stats, await narrate(p.name, p.stats, p.winText)); }
    catch { b.disabled = false; }
  });
  personaRow.appendChild(b);
});

$("#nextBtn").addEventListener("click", () => go(1));
$("#prevBtn").addEventListener("click", () => go(-1));
$("#pngBtn").addEventListener("click", exportPNG);
$("#backBtn").addEventListener("click", () => {
  history.replaceState(null, "", location.pathname);
  $("#view-story").hidden = true;
  $("#view-build").hidden = false;
  state.shared = false;
});
$("#stage").addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") go(1);
  if (e.key === "ArrowLeft") go(-1);
});
$("#stage").addEventListener("click", (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  go(e.clientX - r.left > r.width / 2 ? 1 : -1);
});
let touchX = null;
$("#stage").addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
$("#stage").addEventListener("touchend", (e) => {
  if (touchX == null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 42) go(dx < 0 ? 1 : -1);
  touchX = null;
}, { passive: true });

$("#saveBtn").addEventListener("click", async () => {
  const btn = $("#saveBtn");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    const res = await fetch("/api/wraps", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: state.name, stats: state.stats,
        narrative: { captions: state.narrative.captions, archetypeWhy: state.narrative.archetypeWhy, oneLiner: state.narrative.oneLiner },
        archetype: state.narrative.archetype,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.slug) throw new Error(data.error || "save failed");
    const url = `${location.origin}/?w=${data.slug}`;
    $("#shareUrl").value = url;
    $("#shareLink").hidden = false;
    $("#shareNote").textContent = "Stored in Netlify Database — this link works for anyone, no sign-up needed.";
    btn.hidden = true;
  } catch (e2) {
    $("#shareNote").textContent = "Sharing is warming up — your wrap is on screen; try saving again in a moment.";
    btn.disabled = false; btn.textContent = "Save wrap & get my share link 🔗";
  }
});
$("#copyBtn").addEventListener("click", async () => {
  const input = $("#shareUrl");
  input.select();
  try { await navigator.clipboard.writeText(input.value); $("#copyBtn").textContent = "Copied ✓"; }
  catch { document.execCommand("copy"); }
  setTimeout(() => { $("#copyBtn").textContent = "Copy"; }, 1600);
});

/* ---------- Wall + counter + shared mode ---------- */
async function loadWall() {
  try {
    const res = await fetch("/api/wall");
    const data = await res.json();
    if (typeof data.total === "number") {
      $("#counter").innerHTML = `<b>${fmt(data.total)}</b>&nbsp;builders unwrapped`;
    }
    if (data.latest?.length) {
      $("#wall").hidden = false;
      $("#wallRow").innerHTML = data.latest.map((w) => `
        <a class="wall-item" href="/?w=${w.slug}">
          <div class="w-name">${escapeHtml(w.name)}</div>
          <div class="w-arch">${escapeHtml(w.archetype || "The Steady Builder")}</div>
          <div class="w-meta">👁 ${fmt(w.views)} views</div>
        </a>`).join("");
    }
  } catch { /* wall is decorative; ignore */ }
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

async function loadShared(slug) {
  try {
    const res = await fetch(`/api/wraps/${encodeURIComponent(slug)}`);
    if (!res.ok) return false;
    const row = await res.json();
    state.views = row.views;
    startWrap(row.name, row.stats, {
      captions: row.narrative?.captions || {},
      archetype: row.archetype,
      archetypeWhy: row.narrative?.archetypeWhy || "",
      oneLiner: row.narrative?.oneLiner || "",
      source: "shared",
    });
    state.shared = true;
    $("#shareBox").hidden = true;
    $("#aiBadge").hidden = true;
    renderCard();
    return true;
  } catch { return false; }
}

const sharedSlug = new URLSearchParams(location.search).get("w");
if (sharedSlug) { loadShared(sharedSlug).then((ok) => { if (!ok) loadWall(); }); }
else loadWall();
