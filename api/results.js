// Auto-log real finals from ESPN's public scoreboard into league/results (no key, no Odds API credits).
// Called by the page on load and every 10 minutes, plus a daily Vercel cron. Throttled to one ESPN
// sync every 10 minutes via pm-results/sync.json. Manual results from the commissioner always win.
import fs from "fs";
import { list, put } from "@vercel/blob";
import { finalsFromScoreboard, mergeFinals } from "./_finals.js";

const FUT = JSON.parse(fs.readFileSync(new URL("../src/future.json", import.meta.url), "utf8"));
const IDS = new Set(FUT.map(g => g.id));
const WEEKS = [...new Set(FUT.map(g => g.w))].sort((a, b) => a - b);
const RESULTS = "pm/league/results.json"; // same layout as api/db.js
const SYNC = "pm-results/sync.json";
const EVERY = 10 * 60e3;
const ESPN = w => `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${w}&dates=2026`;

async function readJson(pathname) {
  const { blobs } = await list({ prefix: pathname, limit: 5 });
  const b = blobs.find(x => x.pathname === pathname); if (!b) return null;
  const r = await fetch(`${b.url}?v=${new Date(b.uploadedAt).getTime()}`, { cache: "no-store" });
  return r.ok ? await r.json() : null;
}
const writeJson = (pathname, data, maxAge) =>
  put(pathname, JSON.stringify(data), { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: maxAge });

const PAST = JSON.parse(fs.readFileSync(new URL("../src/past.json", import.meta.url), "utf8"));
async function check(w) {
  const want = PAST.filter(g => g.w === w).map(g => ({ id: `g${w}-${g.a}-${g.h}`, v: g.as > g.hs ? g.a : g.hs > g.as ? g.h : "T" }));
  const resp = await fetch(ESPN(w), { cache: "no-store" });
  if (!resp.ok) return { ok: false, reason: `espn ${resp.status}` };
  const json = await resp.json();
  const got = finalsFromScoreboard(json, w, new Set(want.map(x => x.id)));
  const espnGames = ((json && json.events) || []).map(ev => (((ev.competitions || [])[0] || {}).competitors || []).map(c => `${c.homeAway}:${c.team && c.team.abbreviation}`).join(" "));
  return { ok: true, check: w, expected: want.length, matched: want.filter(x => got[x.id] === x.v).length,
    wrong: want.filter(x => got[x.id] && got[x.id] !== x.v).map(x => [x.id, got[x.id], x.v]),
    missing: want.filter(x => !got[x.id]).map(x => x.id), espnGames };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(200).json({ ok: false, reason: "storage_not_connected" });
  try {
    // Read-only health check against a played week: /api/results?check=12. Writes nothing.
    const cw = Number(req.query && req.query.check);
    if (cw >= 1 && cw <= 12) return res.status(200).json(await check(cw));
    const sync = (await readJson(SYNC)) || { at: 0, applied: {} };
    if (Date.now() - (sync.at || 0) < EVERY) return res.status(200).json({ ok: true, cached: true, added: [] });
    const doc = (await readJson(RESULTS)) || {};
    const r = doc && typeof doc.r === "object" && doc.r ? doc.r : {};
    const finals = {};
    for (const w of WEEKS) {
      const open = FUT.filter(g => g.w === w && !r[g.id] && !(sync.applied || {})[g.id]);
      if (!open.length) continue;
      const resp = await fetch(ESPN(w), { cache: "no-store" });
      if (!resp.ok) throw new Error(`espn ${resp.status} week ${w}`);
      const f = finalsFromScoreboard(await resp.json(), w, IDS);
      Object.assign(finals, f);
      if (!Object.keys(f).length) break; // later weeks haven't been played yet
    }
    const m = mergeFinals(r, sync.applied, finals);
    if (m.added.length) {
      // Re-read right before writing so a result Liam logged during the ESPN fetch isn't lost.
      const fresh = (await readJson(RESULTS)) || {};
      const fr = fresh && typeof fresh.r === "object" && fresh.r ? fresh.r : {};
      const out = { ...fresh, r: { ...fr } };
      for (const id of m.added) if (!out.r[id]) out.r[id] = m.r[id];
      await writeJson(RESULTS, out, 60);
    }
    await writeJson(SYNC, { at: Date.now(), applied: m.applied }, 60);
    return res.status(200).json({ ok: true, added: m.added });
  } catch (e) {
    return res.status(200).json({ ok: false, reason: String(e.message || e) });
  }
}
