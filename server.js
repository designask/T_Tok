import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** Only accept TikTok / Douyin links. */
function isTikTokUrl(url) {
  try {
    const u = new URL(url);
    return /(^|\.)tiktok\.com$/.test(u.hostname) || /(^|\.)douyin\.com$/.test(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Resolve a TikTok URL into metadata + a no-watermark link via tikwm.com.
 * Third-party service — swap the endpoint here if it stops working.
 */
async function resolveVideo(url) {
  const api = `https://www.tikwm.com/api/?hd=1&url=${encodeURIComponent(url)}`;
  const res = await fetch(api, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`Upstream service returned ${res.status}`);

  const json = await res.json();
  if (json.code !== 0 || !json.data) {
    throw new Error(json.msg || "Could not resolve this video.");
  }

  const d = json.data;
  const base = "https://www.tikwm.com";
  const fix = (p) => (p && p.startsWith("http") ? p : p ? base + p : null);

  return {
    id: d.id,
    title: d.title || "",
    author: d.author?.nickname || d.author?.unique_id || "",
    cover: fix(d.cover),
    duration: d.duration,
    noWatermark: fix(d.hdplay) || fix(d.play),
    watermark: fix(d.wmplay),
    music: fix(d.music),
  };
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";

  // prevent path traversal
  const filePath = path.join(PUBLIC_DIR, path.normalize(urlPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
}

async function handleInfo(req, res, query) {
  const url = query.get("url");
  if (!url || !isTikTokUrl(url)) {
    return sendJson(res, 400, { error: "Please provide a valid TikTok URL." });
  }
  try {
    const info = await resolveVideo(url);
    sendJson(res, 200, info);
  } catch (err) {
    sendJson(res, 502, { error: err.message || "Failed to fetch video." });
  }
}

async function handleDownload(req, res, query) {
  const url = query.get("url");
  const type = query.get("type") || "nowm";
  if (!url || !isTikTokUrl(url)) {
    return sendJson(res, 400, { error: "Please provide a valid TikTok URL." });
  }

  try {
    const info = await resolveVideo(url);
    let target;
    let ext = "mp4";
    if (type === "wm") target = info.watermark;
    else if (type === "music") {
      target = info.music;
      ext = "mp3";
    } else target = info.noWatermark;

    if (!target) return sendJson(res, 404, { error: "Requested format not available." });

    const upstream = await fetch(target, {
      headers: { "User-Agent": UA, Referer: "https://www.tikwm.com/" },
    });
    if (!upstream.ok || !upstream.body) {
      return sendJson(res, 502, { error: "Failed to fetch the media file." });
    }

    const safeName = (info.id || "tiktok") + (type === "music" ? "-audio" : "") + "." + ext;
    const headers = {
      "Content-Type": type === "music" ? "audio/mpeg" : "video/mp4",
      "Content-Disposition": `attachment; filename="${safeName}"`,
    };
    const len = upstream.headers.get("content-length");
    if (len) headers["Content-Length"] = len;
    res.writeHead(200, headers);

    const reader = upstream.body.getReader();
    res.on("close", () => reader.cancel().catch(() => {}));
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (err) {
    if (!res.headersSent) sendJson(res, 502, { error: err.message || "Download failed." });
    else res.end();
  }
}

const server = http.createServer((req, res) => {
  const parsed = new URL(req.url, `http://${req.headers.host}`);
  const route = parsed.pathname;
  const query = parsed.searchParams;

  if (route === "/api/info") return handleInfo(req, res, query);
  if (route === "/api/download") return handleDownload(req, res, query);
  return serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`TikTok downloader running at http://localhost:${PORT}`);
});
