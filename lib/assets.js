// Auth-protected static files for the vendored KaTeX distribution. Keeping
// the files local means formulas render offline and never depend on a CDN.
import fs from "node:fs";
import path from "node:path";

const MIME_TYPES = {
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".json": "application/json; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

function reply(res, status, body, extraHeaders = {}) {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(body);
}

export function createAssetHandler(rootDir, prefix) {
  const root = path.resolve(rootDir);
  return async function inquiryTreeAsset(req, res, peer) {
    if (peer?.principal?.kind !== "owner") {
      reply(res, 403, "forbidden");
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      reply(res, 405, "method not allowed", { Allow: "GET, HEAD" });
      return;
    }

    let relative;
    try {
      const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
      if (!pathname.startsWith(prefix)) {
        reply(res, 404, "not found");
        return;
      }
      relative = decodeURIComponent(pathname.slice(prefix.length));
    } catch {
      reply(res, 400, "bad path");
      return;
    }

    if (!relative.startsWith("/") || relative.includes("\0")) {
      reply(res, 404, "not found");
      return;
    }
    const target = path.resolve(root, `.${relative}`);
    const fromRoot = path.relative(root, target);
    if (!fromRoot || fromRoot.startsWith("..") || path.isAbsolute(fromRoot)) {
      reply(res, 404, "not found");
      return;
    }

    let body;
    try {
      const stat = fs.statSync(target);
      if (!stat.isFile()) throw new Error("not a file");
      body = fs.readFileSync(target);
    } catch {
      reply(res, 404, "not found");
      return;
    }

    const type = MIME_TYPES[path.extname(target).toLowerCase()] ?? "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": body.length,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  };
}
