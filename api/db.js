// Group storage for Playoff Machine Plus. One Redis hash holds every doc as JSON.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = process.env.COMMISH_KEY || "";
const H = "pm:docs";
const PATH_RE = /^(seasons\/[A-Za-z0-9_-]{1,64}|league\/(results|meta))$/;

async function redis(cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: `Bearer ${TOK}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const isOwner = k => !!KEY && k === KEY;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!URL_ || !TOK) return res.status(500).json({ error: "storage_not_connected" });
  try {
    if (req.method === "GET") {
      const flat = (await redis(["HGETALL", H])) || [];
      const docs = {};
      for (let i = 0; i < flat.length; i += 2) { try { docs[flat[i]] = JSON.parse(flat[i + 1]); } catch {} }
      return res.status(200).json({ docs });
    }
    if (req.method !== "POST") return res.status(405).end();
    const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { op, path, data, uid, key } = b;
    const owner = isOwner(key);
    if (op === "whoami") return res.status(200).json({ owner });
    if (!PATH_RE.test(path || "")) return res.status(400).json({ error: "invalid_argument" });
    const leagueDoc = path.startsWith("league/");
    const ownSeason = path === "seasons/" + uid && !/^(c-|owner$)/.test(String(uid));
    if (op === "delete") {
      if (!owner) return res.status(403).json({ error: "invalid_argument" });
      await redis(["HDEL", H, path]);
      return res.status(200).json({ ok: true });
    }
    if (op === "set") {
      if (leagueDoc ? !owner : !(owner || ownSeason)) return res.status(403).json({ error: "invalid_argument" });
      const s = JSON.stringify(data ?? null);
      if (s.length > 20000) return res.status(413).json({ error: "invalid_argument" });
      const n = await redis(["HLEN", H]);
      if (n > 300) return res.status(507).json({ error: "quota_exceeded" });
      await redis(["HSET", H, path, s]);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "invalid_argument" });
  } catch (e) {
    return res.status(500).json({ error: "server", detail: String(e.message || e) });
  }
}
