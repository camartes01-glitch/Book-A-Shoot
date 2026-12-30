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

function withTracking(html) {
  if (html.includes("GTM-MGHZHHLM")) return html;
  return html.includes("</head>") ? html.replace("</head>", `${TRACKING}</head>`) : html;
}

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join("/")];
  });
}

function main() {
  if (!fs.existsSync(SRC)) {
    console.log("overlay-marketing-site: no marketing-site folder, nothing to do.");
    return;
  }
  if (!fs.existsSync(DIST)) throw new Error("overlay-marketing-site: dist/ is missing. Run the web export first.");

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
        text = withTracking(text);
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
}

main();
