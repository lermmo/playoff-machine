// Pure helpers for api/results.js: turn an ESPN scoreboard into app finals and merge them.
// The leading underscore keeps Vercel from serving this file as its own route.

// ESPN abbreviations that differ from the app's.
const ALIAS = { WAS: "WSH", LA: "LAR", JAC: "JAX", OAK: "LV", SD: "LAC" };
const ab = x => { const s = String(x || "").toUpperCase(); return ALIAS[s] || s; };

// Completed games in one ESPN week, as {id: winner abbreviation or "T"}. Only ids in `ids` are kept.
export function finalsFromScoreboard(json, week, ids) {
  const out = {};
  for (const ev of (json && json.events) || []) {
    const c = (ev.competitions || [])[0]; if (!c) continue;
    const st = (c.status || ev.status || {}).type || {};
    if (!st.completed) continue;
    const away = (c.competitors || []).find(x => x.homeAway === "away");
    const home = (c.competitors || []).find(x => x.homeAway === "home");
    if (!away || !home) continue;
    const a = ab(away.team && away.team.abbreviation), h = ab(home.team && home.team.abbreviation);
    const id = `g${week}-${a}-${h}`;
    if (!ids.has(id)) continue;
    const sa = Number(away.score), sh = Number(home.score);
    let v = null;
    if (away.winner === true) v = a;
    else if (home.winner === true) v = h;
    else if (Number.isFinite(sa) && Number.isFinite(sh)) v = sa > sh ? a : sh > sa ? h : "T";
    if (v) out[id] = v;
  }
  return out;
}

// Add ESPN finals to the results doc. Manual always wins: an id already in r, or one applied
// before (even if Liam later cleared it), is never written again.
export function mergeFinals(r, applied, finals) {
  const next = { ...(r || {}) }, seen = { ...(applied || {}) }, added = [];
  for (const [id, v] of Object.entries(finals)) {
    if (seen[id]) continue;
    seen[id] = 1;
    if (next[id]) continue;
    next[id] = v; added.push(id);
  }
  return { r: next, applied: seen, added };
}
