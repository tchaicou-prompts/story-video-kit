// Servidor estático mínimo para depurar a composição no navegador: node scripts/serve.mjs [porta]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".wav": "audio/wav", ".woff2": "font/woff2", ".json": "application/json", ".svg": "image/svg+xml" };
const port = +(process.argv[2] || 5177);
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([\\/])+/, "");
  const file = join(ROOT, p || "index.html");
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(file); res.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] || "application/octet-stream" }); res.end(b); }
  catch { res.writeHead(404); res.end("404"); }
}).listen(port, () => console.log("http://localhost:" + port));
