// Records a real "last modified" date per page. A page's date only moves when its visible text changes.
// Run locally after `node scripts/generate-city-pages.js`, then commit scripts/data/lastmod.json.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const STORE = path.join(__dirname, "data", "lastmod.json");
const today = new Date().toISOString().slice(0, 10);
const prev = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, "utf8")) : {};
const next = {};

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}
function routeOf(base, file) {
  let r = "/" + path.relative(base, file).replace(/\\/g, "/").replace(/\.html$/, "");
  r = r.replace(/\/index$/, "") || "/";
  return r;
}
function fingerprint(html) {
  const m = html.match(/<main[\s\S]*?<\/main>/i);
  const body = (m ? m[0] : html)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\?v=[\w.-]+/g, "")
    .replace(/\s+/g, " ");
  return crypto.createHash("md5").update(body).digest("hex").slice(0, 10);
}
let changed = 0;
for (const base of ["generated-site", "marketing-site"]) {
  const dir = path.join(ROOT, base);
  if (!fs.existsSync(dir)) continue;
  for (const f of walk(dir)) {
    const route = routeOf(dir, f);
    if (next[route]) continue; // generated pages win over static ones with the same path
    const h = fingerprint(fs.readFileSync(f, "utf8"));
    const old = prev[route];
    if (old && old.h === h) next[route] = old;
    else { next[route] = { h, d: today }; changed++; }
  }
}
fs.writeFileSync(STORE, JSON.stringify(Object.fromEntries(Object.entries(next).sort())).replace(/},"/g, "},\n\"") + "\n");
console.log(`lastmod: ${Object.keys(next).length} pages, ${changed} new or changed (date ${today})`);
