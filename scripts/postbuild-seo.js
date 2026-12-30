#!/usr/bin/env node
/**
 * Runs after `expo export -p web`.
 *
 * 1. Writes dist/sitemap.xml from the pages that were actually built. A page
 *    is included only when it declares a canonical URL equal to its own path
 *    and is not marked noindex, so the sitemap can never list a duplicate,
 *    private or missing page.
 * 2. Copies the not-found page to dist/404.html so Vercel returns a real 404
 *    status for unknown URLs.
 *
 * Fails the build if a page that must be indexable is missing from the
 * sitemap, so a broken page can't be deployed silently.
 */
const fs = require("fs");
const path = require("path");

const DIST = path.join(__dirname, "..", "dist");
const SITE = "https://www.bookashoot.online";
const MUST_INCLUDE = ["/", "/photographers", "/photographers/hyderabad", "/photographers/wedding/hyderabad"];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "_expo" || entry.name === "assets" ? [] : walk(full);
    return entry.name.endsWith(".html") ? [full] : [];
  });
}

function routeOf(file) {
  const rel = path.relative(DIST, file).split(path.sep).join("/").replace(/\.html$/, "");
  if (rel === "index") return "/";
  return `/${rel.replace(/\/index$/, "")}`;
}

function canonicalPath(html) {
  const tag = html.match(/<link[^>]*rel="canonical"[^>]*>/i);
  const href = tag && tag[0].match(/href="([^"]+)"/i);
  if (!href) return null;
  const url = href[1].replace(/&amp;/g, "&");
  if (!url.startsWith(SITE)) return null;
  return url.slice(SITE.length) || "/";
}

function isNoindex(html) {
  return /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html);
}

function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function priorityFor(route) {
  if (route === "/") return "1.0";
  if (route === "/photographers" || /^\/photographers\/[^/]+$/.test(route)) return "0.9";
  if (/^\/(photographers|cinematography)\/[^/]+\/[^/]+$/.test(route)) return "0.8";
  if (route.startsWith("/guides/")) return "0.7";
  if (route === "/terms" || route === "/privacy") return "0.3";
  return "0.6";
}

// Only a date the page itself declares (JSON-LD dateModified, else datePublished) is used.
// A build date on every page would not be a real modification date.
function lastmodOf(html) {
  const pick = (key) => {
    const m = html.match(new RegExp('"' + key + '"\\s*:\\s*"(\\d{4}-\\d{2}-\\d{2})'));
    return m ? m[1] : null;
  };
  return pick("dateModified") || pick("datePublished");
}

// Pages Vercel redirects away (for example old /blog/* URLs) must not be listed as canonical pages.
function redirectMatchers() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "vercel.json"), "utf8"));
    return (cfg.redirects || [])
      .filter((r) => !r.has && typeof r.source === "string")
      .map((r) => new RegExp("^" + r.source.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/:[A-Za-z]+\*/g, ".*").replace(/:[A-Za-z]+/g, "[^/]+") + "$"));
  } catch {
    return [];
  }
}

// Real per-page dates recorded by scripts/update-lastmod.js (a date moves only when the page text changes).
let STORE = {};
try {
  STORE = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "lastmod.json"), "utf8"));
} catch {}

function main() {
  const redirected = redirectMatchers();
  if (!fs.existsSync(DIST)) throw new Error("dist/ not found: run expo export first.");

  const routes = new Set();
  const lastmods = new Map();
  const imageMap = new Map();
  for (const file of walk(DIST)) {
    const route = routeOf(file);
    if (route.includes("[") || route.includes("(") || route.startsWith("/+") || route.startsWith("/_")) continue;
    const html = fs.readFileSync(file, "utf8");
    if (redirected.some((re) => re.test(route))) continue;
    if (isNoindex(html)) continue;
    if (canonicalPath(html) !== route) continue;
    routes.add(route);
    const imgs = [];
    for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
      const src = (tag.match(/\ssrc="([^"]+)"/i) || [])[1] || (tag.match(/data-late-src="([^"]+)"/i) || [])[1];
      if (!src || src.startsWith("data:") || /\.(svg|ico)(\?|$)/i.test(src)) continue;
      const abs = src.startsWith("/") ? SITE + src.replace(/\?.*$/, "") : src.startsWith(SITE) ? src.replace(/\?.*$/, "") : null;
      if (!abs || imgs.some((i) => i.loc === abs)) continue;
      imgs.push({ loc: abs, title: ((tag.match(/\salt="([^"]*)"/i) || [])[1] || "").trim() });
      if (imgs.length >= 50) break;
    }
    if (imgs.length) imageMap.set(route, imgs);
    const lm = (STORE[route] && STORE[route].d) || lastmodOf(html);
    if (lm) lastmods.set(route, lm);
  }

  const missing = MUST_INCLUDE.filter((r) => !routes.has(r));
  if (missing.length) {
    throw new Error(`Sitemap is missing required pages: ${missing.join(", ")}. Check their canonical tags.`);
  }

  const sorted = [...routes].sort((a, b) => Number(priorityFor(b)) - Number(priorityFor(a)) || a.localeCompare(b));
  const body = sorted
    .map(
      (route) =>
        `  <url>\n    <loc>${escapeXml(SITE + (route === "/" ? "/" : route))}</loc>\n${lastmods.has(route) ? `    <lastmod>${lastmods.get(route)}</lastmod>\n` : ""}    <priority>${priorityFor(route)}</priority>\n  </url>`,
    )
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST, "sitemap.xml"), xml);

  // Image sitemap: every real picture shown on an indexable page, so Google Images can find them.
  const decode = (t) => t.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");
  const imgBody = sorted
    .filter((r) => imageMap.has(r))
    .map(
      (r) =>
        `  <url>\n    <loc>${escapeXml(SITE + (r === "/" ? "/" : r))}</loc>\n${imageMap
          .get(r)
          .map((i) => `    <image:image>\n      <image:loc>${escapeXml(i.loc)}</image:loc>${i.title ? `\n      <image:title>${escapeXml(decode(i.title))}</image:title>` : ""}\n    </image:image>`)
          .join("\n")}\n  </url>`,
    )
    .join("\n");
  fs.writeFileSync(
    path.join(DIST, "image-sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${imgBody}\n</urlset>\n`,
  );

  const notFound = path.join(DIST, "+not-found.html");
  if (fs.existsSync(notFound)) fs.copyFileSync(notFound, path.join(DIST, "404.html"));

  console.log(`postbuild-seo: sitemap.xml with ${sorted.length} pages; 404.html ${fs.existsSync(notFound) ? "written" : "skipped"}`);
}

main();
