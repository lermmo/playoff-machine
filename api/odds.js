// Live FanDuel odds via The Odds API (the-odds-api.com), cached in Vercel Blob so the
// free tier (500 credits a month) covers the whole group. Key lives in ODDS_API_KEY.
import { list, put } from "@vercel/blob";

const KEY = process.env.ODDS_API_KEY || "";
const BASE = "https://api.the-odds-api.com/v4";
const CACHE = "pm-odds/live.json";
const BOOK = "fanduel";

// Full team name -> app abbreviation
const TEAMS = {
  "Buffalo Bills": "BUF", "New England Patriots": "NE", "New York Jets": "NYJ", "Miami Dolphins": "MIA",
  "Jacksonville Jaguars": "JAX", "Houston Texans": "HOU", "Indianapolis Colts": "IND", "Tennessee Titans": "TEN",
  "Cincinnati Bengals": "CIN", "Pittsburgh Steelers": "PIT", "Cleveland Browns": "CLE", "Baltimore Ravens": "BAL",
  "Denver Broncos": "DEN", "Kansas City Chiefs": "KC", "Las Vegas Raiders": "LV", "Los Angeles Chargers": "LAC",
  "San Francisco 49ers": "SF", "Seattle Seahawks": "SEA", "Los Angeles Rams": "LAR", "Arizona Cardinals": "ARI",
  "Chicago Bears": "CHI", "Detroit Lions": "DET", "Minnesota Vikings": "MIN", "Green Bay Packers": "GB",
  "Carolina Panthers": "CAR", "Tampa Bay Buccaneers": "TB", "Atlanta Falcons": "ATL", "New Orleans Saints": "NO",
  "Washington Commanders": "WSH", "New York Giants": "NYG", "Dallas Cowboys": "DAL", "Philadelphia Eagles": "PHI",
};
const ab = n => TEAMS[n] || null;

async function get(path, params = {}) {
  const q = new URLSearchParams({ apiKey: KEY, ...params });
  const r = await fetch(`${BASE}${path}?${q}`, { cache: "no-store" });
  const left = Number(r.headers.get("x-requests-remaining"));
  if (!r.ok) throw new Error(`odds_api ${r.status} ${path}`);
  return { data: await r.json(), left: Number.isFinite(left) ? left : null };
}

// Pick FanDuel if it has the market, else the first book that does.
function bookFor(ev, market) {
  const bs = (ev.bookmakers || []).filter(b => (b.markets || []).some(m => m.key === market));
  return bs.find(b => b.key === BOOK) || bs[0] || null;
}

// Classify an outright market by its title: SB, AFC, NFC, or a division like "AFC East".
function outrightKind(s) {
  const t = `${s.title} ${s.description || ""} ${s.key}`.toLowerCase();
  if (/super ?bowl/.test(t)) return "SB";
  const div = t.match(/\b(afc|nfc)[ _-]?(east|west|north|south)\b/);
  if (div) return `${div[1].toUpperCase()} ${div[2][0].toUpperCase()}${div[2].slice(1)}`;
  const conf = t.match(/\b(afc|nfc)\b/);
  if (conf && /(champ|winner|conference)/.test(t)) return conf[1].toUpperCase();
  return null;
}

async function fetchLive() {
  const sports = (await get("/sports", { all: "true" })).data; // free call
  const outs = sports.filter(s => s.active && s.has_outrights && /football/i.test(s.group) && /nfl/i.test(`${s.key} ${s.title} ${s.description}`))
    .map(s => ({ s, kind: outrightKind(s) })).filter(x => x.kind);
  const out = { at: Date.now(), book: BOOK, futures: {}, books: {}, games: {}, markets: outs.map(x => x.s.key), left: null };
  for (const { s, kind } of outs) {
    const r = await get(`/sports/${s.key}/odds`, { regions: "us", markets: "outrights", oddsFormat: "american" });
    out.left = r.left;
    for (const ev of r.data) {
      const b = bookFor(ev, "outrights"); if (!b) continue;
      const m = b.markets.find(m => m.key === "outrights");
      const px = {}; for (const o of m.outcomes) { const t = ab(o.name); if (t) px[t] = o.price; }
      if (Object.keys(px).length) { out.futures[kind] = px; out.books[kind] = b.title; }
    }
  }
  const g = await get("/sports/americanfootball_nfl/odds", { regions: "us", markets: "h2h,spreads", oddsFormat: "american" });
  out.left = g.left;
  for (const ev of g.data) {
    const a = ab(ev.away_team), h = ab(ev.home_team); if (!a || !h) continue;
    const b = bookFor(ev, "h2h"); if (!b) continue;
    const ml = b.markets.find(m => m.key === "h2h"), sp = b.markets.find(m => m.key === "spreads");
    const p = n => ml && (ml.outcomes.find(o => o.name === n) || {}).price;
    const s = n => sp && (sp.outcomes.find(o => o.name === n) || {}).point;
    out.games[`${a}-${h}`] = { t: ev.commence_time, book: b.title, ml: [p(ev.away_team) ?? null, p(ev.home_team) ?? null], sp: [s(ev.away_team) ?? null, s(ev.home_team) ?? null] };
  }
  return out;
}

// Spread the remaining credits over the rest of the month. Each refresh costs (outright markets + 2).
function ttlMs(c) {
  if (!c || c.left == null) return 3 * 3600e3;
  const cost = (c.markets ? c.markets.length : 0) + 2;
  const d = new Date(), end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  const hoursLeft = Math.max(1, (end - d) / 3600e3);
  const refreshes = Math.max(0, Math.floor((c.left - 10) / cost));
  if (!refreshes) return hoursLeft * 3600e3;
  return Math.max(3600e3, (hoursLeft / refreshes) * 3600e3);
}

async function readCache() {
  try {
    const { blobs } = await list({ prefix: CACHE, limit: 1 });
    const b = blobs.find(x => x.pathname === CACHE); if (!b) return null;
    const r = await fetch(`${b.url}?v=${new Date(b.uploadedAt).getTime()}`, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export default async function handler(req, res) {
  if (!KEY) { res.setHeader("Cache-Control", "s-maxage=300"); return res.status(200).json({ live: false, reason: "no_key" }); }
  let c = await readCache(), err = null;
  if (!c || Date.now() - c.at > ttlMs(c)) {
    try {
      const fresh = await fetchLive();
      if (Object.keys(fresh.futures).length || Object.keys(fresh.games).length) {
        c = fresh;
        if (process.env.BLOB_READ_WRITE_TOKEN) await put(CACHE, JSON.stringify(c), { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
      }
    } catch (e) { err = String(e.message || e); }
  }
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");
  if (!c) return res.status(200).json({ live: false, reason: err || "empty" });
  return res.status(200).json({ live: true, ...c, err });
}
