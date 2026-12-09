#!/usr/bin/env node
// Serves the four built sites locally, each on its own origin, and applies each site's
// own _headers file the way Cloudflare Pages and Netlify do. So a header that is missing
// in production is missing here too.
//
//   node tools/serve.mjs            serves dist/local on the origins in deploy/origins.json
//
// Binds to loopback only. No directory listings, no files outside the site folder.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const origins = JSON.parse(readFileSync(join(ROOT, "deploy", "origins.json"), "utf8")).local;
const SITES = [["soi", origins.SOI_ORIGIN], ["desk-vn", origins.SENDING_ORIGIN], ["desk-jp", origins.RECEIVING_ORIGIN], ["agency", origins.AGENCY_ORIGIN]];
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".hocon": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8",
  ".png": "image/png", ".ico": "image/x-icon",
};

/** Parse a _headers file into [{pattern, headers}]. Patterns may end in "*". */
export function parseHeaders(text) {
  const rules = [];
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      current = { pattern: raw.trim(), headers: [] };
      rules.push(current);
    } else if (current) {
      const index = raw.indexOf(":");
      if (index > 0) current.headers.push([raw.slice(0, index).trim(), raw.slice(index + 1).trim()]);
    }
  }
  return rules;
}

export function headersFor(rules, path) {
  const out = [];
  for (const rule of rules) {
    const hit = rule.pattern.endsWith("*") ? path.startsWith(rule.pattern.slice(0, -1)) : path === rule.pattern;
    if (hit) out.push(...rule.headers);
  }
  return out;
}

function serve(site, origin) {
  const dir = join(ROOT, "dist", "local", site);
  const url = new URL(origin);
  const host = url.hostname.replace(/^\[|\]$/g, "") === "::1" ? "::1" : "127.0.0.1";
  const server = createServer((request, response) => {
    const rules = existsSync(join(dir, "_headers")) ? parseHeaders(readFileSync(join(dir, "_headers"), "utf8")) : [];
    let path = decodeURIComponent(new URL(request.url, origin).pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(dir, path));
    if (!file.startsWith(dir + sep) || path === "/_headers" || path === "/_redirects" || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Method not allowed");
      return;
    }
    response.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream");
    response.setHeader("Cache-Control", "no-store");
    for (const [name, value] of headersFor(rules, path)) response.setHeader(name, value);
    response.writeHead(200);
    response.end(request.method === "HEAD" ? undefined : readFileSync(file));
  });
  server.listen(Number(url.port), host, () => console.log(`${site.padEnd(8)} ${origin}/`));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const [site, origin] of SITES) serve(site, origin);
}
