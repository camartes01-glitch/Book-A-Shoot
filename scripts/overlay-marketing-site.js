#!/usr/bin/env node
/**
 * Runs after `expo export -p web`, before postbuild-seo.js.
 *
 * Lays the public marketing site (marketing-site/, built by the SEO agency) over the exported web app, so
 * www.bookashoot.online serves the new home page, service pages, city pages, CamReels pages and guides, while
 * the app's own pages (login, booking, bookings, chat, profile, auth callback, terms, privacy) stay as they are.
 *
 * For every page it:
 *  - points the address in canonical links, social tags, schema and llms files at www.bookashoot.online
 *    (the agency's pages were written for bookashoot.online, and the app lives on www);
 *  - adds the same Google Tag Manager, Google tag and Meta Pixel code the app pages carry, so analytics and ad
 *    conversions keep working on the new pages.
 *
 * It fails the build instead of silently overwriting a file the app needs.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "marketing-site");
const GEN = path.join(ROOT, "generated-site"); // city pages built from live data by generate-city-pages.js
const DIST = path.join(ROOT, "dist");

const OLD_HOST = "https://bookashoot.online";
const NEW_HOST = "https://www.bookashoot.online";

// Pages that must always come from the app, never from the marketing site
const APP_OWNED = new Set([
  "login.html",
  "terms.html",
  "privacy.html",
  "profile.html",
  "bookings.html",
  "messages.html",
  "notifications.html",
  "otp.html",
  "forgot-password.html",
  "complete-profile.html",
  "landing.html",
  "events.html",
  "404.html",
]);
const APP_OWNED_DIRS = new Set(["booking", "bookings", "chat", "auth", "support", "_expo"]);

// Loaded after the page has finished and settled (or on the first touch, scroll or key press, whichever is first),
// so analytics and ad pixels never compete with the first paint. The tags and ids are the same as the app pages use.
const TRACKING = `<script>(function(){var done=false;function start(){if(done)return;done=true;
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-MGHZHHLM');
var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=G-GXE7WDJD9N';document.head.appendChild(g);
window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};gtag('js',new Date());gtag('config','G-GXE7WDJD9N');
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','2290402488406854');fbq('track','PageView');}
['pointerdown','keydown','scroll','touchstart'].forEach(function(e){window.addEventListener(e,start,{once:true,passive:true});});
function later(){setTimeout(start,2500);}if(document.readyState==='complete')later();else window.addEventListener('load',later);})();</script>
`;

const TEXT_EXT = new Set([".html", ".txt", ".xml", ".md"]);

function toNewHost(text) {
  return text.split(OLD_HOST).join(NEW_HOST);
}

// The tracking code lives in one cached file instead of being repeated inside every page.
const TRACKING_FILE = TRACKING.replace(/^<script>/, "").replace(/<\/script>\s*$/, "");
const TRACKING_TAG = '<script src="/assets/js/tracking.js?v=1" defer></script>';
function withTracking(html) {
  if (html.includes("GTM-MGHZHHLM") || html.includes("/assets/js/tracking.js")) return html;
  return html.includes("</head>") ? html.replace("</head>", `${TRACKING_TAG}</head>`) : html;
}

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join("/")];
  });
}

// ---- Page-level extras added to every marketing page at build time -------------------------------------------------
let LASTMOD = {};
try {
  LASTMOD = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "lastmod.json"), "utf8"));
} catch {}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const prettyDate = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const PAGE_TYPES = new Set(["WebPage", "AboutPage", "CollectionPage", "ContactPage", "Article", "BlogPosting", "FAQPage", "ItemList"]);

function routeOf(rel) {
  return ("/" + rel.replace(/\.html$/, "")).replace(/\/index$/, "") || "/";
}

function patchLd(html, route, date) {
  return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (all, json) => {
    let data;
    try {
      data = JSON.parse(json);
    } catch {
      return all;
    }
    const nodes = Array.isArray(data) ? data : data["@graph"] ? data["@graph"] : [data];
    for (const n of nodes) {
      if (!n || typeof n !== "object") continue;
      const types = [].concat(n["@type"] || []);
      if (types.some((t) => PAGE_TYPES.has(t) && t !== "FAQPage" && t !== "ItemList") && !n.dateModified) {
        n.dateModified = date;
        if (!n.inLanguage) n.inLanguage = "en-IN";
      }
      // Homepage and contact page: describe the business as a nationwide service so it is understood as a local-style business.
      if (types.includes("Organization")) {
        if (!n.hasMap) n.hasMap = MAP_URL;
        const same = [].concat(n.sameAs || []);
        for (const u of [GBP_URL, MAP_URL]) if (!same.includes(u)) same.push(u);
        n.sameAs = same;
      }
      if (types.includes("Organization") && (route === "/" || route === "/contact") && !types.includes("ProfessionalService")) {
        n["@type"] = ["Organization", "ProfessionalService"];
        if (!n.areaServed) n.areaServed = { "@type": "Country", name: "India" };
        if (!n.openingHoursSpecification) {
          n.openingHoursSpecification = {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: "09:00",
            closes: "21:00",
          };
        }
      }
    }
    return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
  });
}

// Descriptions between 150 and 160 characters read best in search results. Short ones get a plain closing line.
const DESC_TAILS = [
  [" Verified photographers, zero commission.", "commission"],
  [" Book online in minutes.", "minutes"],
  [" No platform fee.", "platform fee"],
  [" Verified pros.", "verified"],
  [" Zero commission.", "commission"],
  [" Pay directly.", "pay "],
  [" Book online.", "book online"],
  [" Free to request.", "free"],
  [" Get started today.", "get started"],
  [" Simple and quick.", "quick"],
  [" Start today.", "start"],
  [" Try it now.", "try it"],
  [" Takes minutes.", "minutes"],
  [" Easy.", "easy"],
  [" Fast.", "fast"],
  [" Simple.", "simple"],
];
function fitDescription(html) {
  const m = html.match(/<meta name="description" content="([^"]*)"/i);
  if (!m) return html;
  if (m[1].length > 160) {
    // Too long: keep whole sentences that fit, else cut at a word boundary.
    const sentences = m[1].split(/(?<=[.!?])\s+/);
    let cut = "";
    for (const sn of sentences) if ((cut ? cut + " " + sn : sn).length <= 160) cut = cut ? cut + " " + sn : sn;
    if (cut.length < 120) cut = m[1].slice(0, 157).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + ".";
    const old = m[1];
    html = html.split(`content="${old}"`).join(`content="${cut}"`);
    return fitDescription(html);
  }
  if (m[1].length >= 150) return html;
  let d = m[1].replace(/\s+$/, "");
  if (!/[.!?]$/.test(d)) d += ".";
  const low = d.toLowerCase();
  const usable = DESC_TAILS.filter(([t, k]) => !low.includes(k));
  let best = null;
  const tryAdd = (cur, from, depth, used) => {
    if (best) return;
    if (cur.length >= 150 && cur.length <= 160) {
      best = cur;
      return;
    }
    if (depth === 0 || cur.length > 160) return;
    for (let i = from; i < usable.length; i++) {
      const [t, k] = usable[i];
      if (used.some((u) => u.includes(k) || k.includes(u))) continue;
      tryAdd(cur + t, i + 1, depth - 1, used.concat(k));
    }
  };
  tryAdd(d, 0, 5, []);
  return best ? html.split(`content="${m[1]}"`).join(`content="${best}"`) : html;
}

const MAP_URL = "https://maps.app.goo.gl/ZPViYtUftMEbeE4N9";
const GBP_URL = "https://share.google/E8YhlW38TeZ34fMaQ";
const ADDRESS = "Ratan Tata Innovation Hub, Vijayawada, Andhra Pradesh";

function enhance(html, rel) {
  const route = routeOf(rel);
  // Footer address opens the map; a second link opens the Google Business Profile.
  html = html.split(`${ADDRESS}</p>`).join(
    `<a href="${MAP_URL}" target="_blank" rel="noopener">${ADDRESS}</a><br><a href="${GBP_URL}" target="_blank" rel="noopener">Book A Shoot on Google</a></p>`,
  );
  html = html.split('<a href="/privacy">Privacy</a>').join('<a href="/privacy">Privacy</a>\n        <a href="/unsubscribe">Unsubscribe</a>');
  // Hero story line + "How to book" button on every inner-page hero that does not already have one
  if (html.includes('class="phero ') && !html.includes("ct-hero__story") && !/^how-to-book|^how-it-works/.test(rel)) {
    const story = '<p class="ct-hero__story" style="margin:14px 0 0;max-width:560px;font-size:15px;line-height:1.55;font-weight:600;color:#fff;background:rgba(17,24,39,.55);border-left:4px solid #FF6B35;padding:10px 14px;border-radius:0 12px 12px 0">No endless scrolling through hundreds of profiles. Share your requirements and budget once, and we match your best six in minutes.</p>';
    html = html.replace("</h1>", `</h1>${story}<a class="btn btn--ghost-light" href="/how-to-book" style="margin-top:14px">How to book</a>`);
  }
  if (!html.includes("/assets/js/app-banner.js") && html.includes("</body>")) html = html.replace("</body>", '<script src="/assets/js/app-banner.js?v=1" defer></script></body>');
  if (!/noindex/i.test(html)) html = fitDescription(html);
  const noindex = /<meta name="robots" content="[^"]*noindex/i.test(html);
  const date = (LASTMOD[route] && LASTMOD[route].d) || new Date().toISOString().slice(0, 10);
  let head = "";
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/i) || [])[1];
  if (canon && !noindex && !/hreflang=/.test(html)) {
    head += `<link rel="alternate" hreflang="en-IN" href="${canon}"><link rel="alternate" hreflang="x-default" href="${canon}">`;
  }
  if (!/rel="dns-prefetch"/.test(html)) head += `<link rel="dns-prefetch" href="//camartes.com">`;
  if (!/article:modified_time/.test(html)) head += `<meta property="article:modified_time" content="${date}"><meta property="og:updated_time" content="${date}">`;
  html = html.replace("</head>", `${head}</head>`);
  html = patchLd(html, route, date);
  if (!/class="page-updated"/.test(html) && html.includes("</main>")) {
    html = html.replace(
      "</main>",
      `<p class="page-updated" style="max-width:1200px;margin:0 auto;padding:12px 20px 28px;font-size:13px;line-height:1.5;color:#4b5563">Last updated: <time datetime="${date}">${prettyDate(date)}</time></p></main>`,
    );
  }
  return html;
}

// Shrinks the site's own scripts and styles (vendor files are already minified). Sources stay readable in the repo.
function minifyAssets() {
  let minify, css;
  try {
    ({ minify } = require("terser"));
    css = require("lightningcss");
  } catch (e) {
    console.warn("overlay-marketing-site: minifier not available, assets left as they are.", e.message);
    return Promise.resolve();
  }
  const jobs = [];
  for (const [sub, ext] of [["js", ".js"], ["css", ".css"]]) {
    const dir = path.join(DIST, "assets", sub);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(ext) || f.endsWith(".min" + ext) || !fs.statSync(path.join(dir, f)).isFile()) continue;
      jobs.push([path.join(dir, f), ext]);
    }
  }
  return Promise.all(
    jobs.map(async ([file, ext]) => {
      const src = fs.readFileSync(file, "utf8");
      let out = src;
      if (ext === ".js") {
        const r = await minify(src, { compress: true, mangle: true, format: { comments: false } });
        if (r.code) out = r.code;
      } else {
        out = css.transform({ filename: file, code: Buffer.from(src), minify: true }).code.toString();
      }
      if (out.length < src.length) fs.writeFileSync(file, out);
      return [src.length, out.length];
    }),
  ).then((sizes) => {
    const before = sizes.reduce((a, b) => a + b[0], 0);
    const after = sizes.reduce((a, b) => a + b[1], 0);
    console.log(`overlay-marketing-site: minified ${sizes.length} asset files, ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB.`);
  });
}

function main() {
  if (!fs.existsSync(SRC)) {
    console.log("overlay-marketing-site: no marketing-site folder, nothing to do.");
    return;
  }
  if (!fs.existsSync(DIST)) throw new Error("overlay-marketing-site: dist/ is missing. Run the web export first.");

  fs.mkdirSync(path.join(DIST, "assets", "js"), { recursive: true });
  fs.writeFileSync(path.join(DIST, "assets", "js", "tracking.js"), TRACKING_FILE);
  let pages = 0;
  let files = 0;
  const clashes = [];

  const sources = [SRC, ...(fs.existsSync(GEN) ? [GEN] : [])];
  const jobs = sources.flatMap((dir) => listFiles(dir).map((rel) => [dir, rel]));
  for (const [dir, rel] of jobs) {
    const top = rel.split("/")[0];
    if (APP_OWNED.has(rel) || APP_OWNED_DIRS.has(top)) {
      throw new Error(`overlay-marketing-site: ${path.basename(dir)}/${rel} would replace an app page. Remove it.`);
    }
    const from = path.join(dir, rel);
    const to = path.join(DIST, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });

    const ext = path.extname(rel).toLowerCase();
    if (TEXT_EXT.has(ext)) {
      let text = toNewHost(fs.readFileSync(from, "utf8"));
      if (ext === ".html") {
        text = withTracking(enhance(text, rel));
        // Point AI crawlers at the plain-text site summary from every page.
        if (!/href="\/llms\.txt"/.test(text)) {
          text = text.replace("</head>", '<link rel="alternate" type="text/markdown" href="/llms.txt" title="Plain-text summary for AI assistants"></head>');
        }
        pages += 1;
      }
      fs.writeFileSync(to, text);
    } else {
      // Assets (images, fonts, css, js) share dist/assets with the app's own hashed files. Never overwrite a different one.
      if (fs.existsSync(to) && rel.startsWith("assets/") && !fs.readFileSync(to).equals(fs.readFileSync(from))) {
        clashes.push(rel);
        continue;
      }
      fs.copyFileSync(from, to);
    }
    files += 1;
  }

  if (clashes.length) {
    throw new Error(`overlay-marketing-site: these files already exist in the app build with different content:\n${clashes.join("\n")}`);
  }
  console.log(`overlay-marketing-site: laid ${pages} pages and ${files} files over the app build.`);
  return minifyAssets();
}

Promise.resolve(main()).catch((e) => {
  console.error(e);
  process.exit(1);
});
