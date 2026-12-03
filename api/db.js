// Group storage for Playoff Machine Plus, on Vercel Blob. One small JSON file per doc.
import { list, put, del } from "@vercel/blob";

const KEY = process.env.COMMISH_KEY || "";
const PREFIX = "pm/";
const PATH_RE = /^(seasons\/[A-Za-z0-9_-]{1,64}|league\/(results|meta))$/;
const isOwner = k => !!KEY && k === KEY;

async function allBlobs() {
  const out = []; let cursor;
  do { const r = await list({ prefix: PREFIX, cursor, limit: 1000 }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out;
}
const docPath = b => b.pathname.slice(PREFIX.length).replace(/\.json$/, "");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(500).json({ error: "storage_not_connected" });
  try {
    if (req.method === "GET") {
      const blobs = await allBlobs();
      const docs = {};
      await Promise.all(blobs.map(async b => {
        try {
          const v = new Date(b.uploadedAt).getTime();
          const r = await fetch(`${b.url}?v=${v}`, { cache: "no-store" });
          if (r.ok) docs[docPath(b)] = await r.json();
        } catch {}
      }));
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
    const pathname = PREFIX + path + ".json";
    if (op === "delete") {
      if (!owner) return res.status(403).json({ error: "invalid_argument" });
      const hit = (await allBlobs()).find(x => x.pathname === pathname);
      if (hit) await del(hit.url);
      return res.status(200).json({ ok: true });
    }
    if (op === "set") {
      if (leagueDoc ? !owner : !(owner || ownSeason)) return res.status(403).json({ error: "invalid_argument" });
      const s = JSON.stringify(data ?? null);
      if (s.length > 20000) return res.status(413).json({ error: "invalid_argument" });
      if ((await allBlobs()).length > 300) return res.status(507).json({ error: "quota_exceeded" });
      await put(pathname, s, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "invalid_argument" });
  } catch (e) {
    return res.status(500).json({ error: "server", detail: String(e.message || e) });
  }
}
