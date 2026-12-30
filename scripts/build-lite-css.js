#!/usr/bin/env node
/**
 * Builds marketing-site/assets/css/site-lite.css: site.css with every rule removed that no
 * generator-built page (city, ranking, founder, intent, map pages) can use. The full site.css has
 * about 2,100 rules and many :has() selectors that add style and layout time on mobile.
 *
 * Run after generate-city-pages.js whenever site.css or the generated templates change, and commit
 * the result:   node scripts/generate-city-pages.js && node scripts/build-lite-css.js
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "marketing-site", "assets", "css", "site.css");
const OUT = path.join(ROOT, "marketing-site", "assets", "css", "site-lite.css");
const fwd = (p) => p.replace(/\\/g, "/");

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".html") ? [path.join(d, e.name)] : []));

// only pages built entirely by the generator (they share one set of components)
const pages = walk(path.join(ROOT, "generated-site")).filter((f) => fs.readFileSync(f, "utf8").includes('<main id="main" class="ct">'));
const dir = path.join(os.tmpdir(), "lite-content");
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
pages.forEach((f, i) => fs.copyFileSync(f, path.join(dir, `${i}.html`)));

// classes the shared scripts add at run time
const js = ["main.js", "motion.js"].map((f) => fs.readFileSync(path.join(ROOT, "marketing-site", "assets", "js", f), "utf8")).join("\n");
const added = new Set();
for (const m of js.matchAll(/classList\.(?:add|toggle|remove)\(([^)]*)\)/g)) for (const q of m[1].matchAll(/["']([^"']+)["']/g)) added.add(q[1]);

for (const m of js.matchAll(/className\s*=\s*["']([^"']+)["']/g)) m[1].split(/\s+/).forEach((c) => added.add(c));
for (const m of js.matchAll(/class=\\?["']([^"'\\]+)/g)) m[1].split(/\s+/).forEach((c) => added.add(c));
const mapJs = fs.readFileSync(path.join(ROOT, "marketing-site", "assets", "js", "cities-map.js"), "utf8");
for (const m of mapJs.matchAll(/(?:className\s*=|class=\\?)["']([^"'\\]+)/g)) m[1].split(/\s+/).forEach((c) => added.add(c));
const cfg = path.join(os.tmpdir(), "purgecss.bas.config.js");
fs.writeFileSync(
  cfg,
  `module.exports = {
  content: [${JSON.stringify(fwd(dir) + "/*.html")}],
  css: [${JSON.stringify(fwd(SRC))}],
  output: ${JSON.stringify(fwd(OUT))},
  keyframes: true, fontFace: false, variables: true,
  safelist: { standard: [/^is-/, /^has-/, /^js-/, /^no-js/, /^menu-open/].concat(${JSON.stringify([...added])}) },
};`
);
console.log(`lite CSS: ${pages.length} generated pages, ${added.size} script-added classes kept`);
// purgecss writes a directory when given --output; build to a temp dir and move the file
const tmpOut = path.join(os.tmpdir(), "lite-out");
fs.rmSync(tmpOut, { recursive: true, force: true });
execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["--yes", "purgecss", "--config", cfg, "--output", fwd(tmpOut)], { stdio: "inherit", shell: true });
fs.copyFileSync(path.join(tmpOut, "site.css"), OUT);
const a = fs.statSync(SRC).size;
const b = fs.statSync(OUT).size;
console.log(`site.css ${Math.round(a / 1024)} KB -> site-lite.css ${Math.round(b / 1024)} KB`);
