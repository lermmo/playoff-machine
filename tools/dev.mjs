// Local dev server: serves index.html and an in-memory /api/db with the same rules as api/db.js.
// Run: node tools/dev.mjs   then open http://localhost:3000  (commissioner: http://localhost:3000/?key=dev)
import http from "http"; import fs from "fs"; import path from "path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const KEY = process.env.COMMISH_KEY || "dev"; const DOCS = {};
const PATH_RE = /^(seasons\/[A-Za-z0-9_-]{1,64}|league\/(results|meta))$/;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".json": "application/json" };
http.createServer((req, res) => {
  let body = ""; req.on("data", c => body += c); req.on("end", () => {
    const send = (code, o) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
    if (req.url.startsWith("/api/results")) return send(200, { ok: true, added: [] });
    if (req.url.startsWith("/api/odds")) return send(200, { live: false, reason: "dev" });
    if (req.url.startsWith("/api/db")) {
      if (req.method === "GET") return send(200, { docs: DOCS });
      const { op, path: p, data, uid, key } = JSON.parse(body || "{}"); const owner = key === KEY;
      if (op === "whoami") return send(200, { owner });
      if (!PATH_RE.test(p || "")) return send(400, { error: "invalid_argument" });
      const own = p === "seasons/" + uid && !/^(c-|owner$)/.test(String(uid));
      if (op === "delete") { if (!owner) return send(403, { error: "invalid_argument" }); delete DOCS[p]; return send(200, { ok: true }); }
      if (op === "set") { if (p.startsWith("league/") ? !owner : !(owner || own)) return send(403, { error: "invalid_argument" }); DOCS[p] = data; return send(200, { ok: true }); }
      return send(400, { error: "invalid_argument" });
    }
    const f = path.join(ROOT, req.url.split("?")[0] === "/" ? "index.html" : req.url.split("?")[0]);
    if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); res.end(fs.readFileSync(f)); }
    else { res.writeHead(404); res.end(); }
  });
}).listen(process.env.PORT || 3000, () => console.log("dev server on http://localhost:" + (process.env.PORT || 3000)));
