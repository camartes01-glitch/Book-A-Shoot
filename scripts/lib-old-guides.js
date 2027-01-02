/* Turns the 15 earlier guides (originals kept in scripts/data/old-guides/) into article-template data,
   so every guide on the site shares one design. Used by generate-articles.js. */
const fs = require("fs");
const path = require("path");
const DIR = path.join(__dirname, "data", "old-guides");
const CARDS = JSON.parse(fs.readFileSync(path.join(DIR, "_cards.json"), "utf8"));

const CAT = {
  "how-many-photographers-do-you-need-for-a-wedding": "weddings", "how-to-plan-a-pre-wedding-shoot-timeline-with-outfit-changes": "weddings", "two-venue-wedding-photography-hyderabad": "weddings",
  "multi-day-wedding-photography-planning": "weddings", "indian-wedding-photography-trends-2026": "weddings", "what-to-ask-your-wedding-videographer-about-audio": "weddings",
  "best-photography-services-in-hyderabad": "booking", "best-photography-services-in-bangalore-7-options-compared": "booking", "booking-a-photographer-anywhere-in-india": "booking",
  "dslr-reels-guide": "camreels", "how-to-brief-a-talking-head-reel": "camreels", "how-to-plan-a-month-of-reels-for-one-shoot": "camreels", "how-to-prepare-restaurant-for-reels-shoot": "camreels",
  "how-to-review-first-cut-of-reel": "camreels", "what-to-confirm-before-booking-a-monthly-reel-package": "camreels",
};
// these four earlier guides had no visible date; dates are set in order so they sort below the dated ones
const FALLBACK_DATE = { "indian-wedding-photography-trends-2026": "2026-09-15", "multi-day-wedding-photography-planning": "2026-10-05", "dslr-reels-guide": "2026-10-20", "booking-a-photographer-anywhere-in-india": "2026-11-05" };
const DEFAULT_LINKS = {
  weddings: ["/wedding-photography", "/candid-photography", "/wedding-cinematography", "/how-to-book"],
  camreels: ["/camreels", "/camreels/brand", "/camreels/content-creators", "/how-to-book"],
  booking: ["/photographers", "/photographers/locations", "/how-to-book", "/why-choose-us"],
};
const MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
const txt = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#039;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const attr = (tag, n) => { const m = tag.match(new RegExp(`\\s${n}="([^"]*)"`)); return m ? m[1] : ""; };
const slugId = (h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
const cleanAttrs = (h) => h.replace(/\sclass="[^"]*"/g, "").replace(/\sstyle="[^"]*"/g, "").replace(/\sdata-[a-z-]+(="[^"]*")?/g, "").replace(/\sfetchpriority="[^"]*"/g, "");

function imgParts(tag, fallbackAlt) {
  return { src: attr(tag, "src"), srcset: attr(tag, "srcset"), w: attr(tag, "width"), h: attr(tag, "height"), alt: attr(tag, "alt") || fallbackAlt };
}

function load() {
  return CARDS.map((c, idx) => {
    const slug = c.slug;
    const src = fs.readFileSync(path.join(DIR, slug + ".html"), "utf8");
    const head = src.slice(0, src.indexOf("</head>"));
    const title0 = txt((head.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || c.title);
    const desc = txt(attr((head.match(/<meta name="description"[^>]*>/) || [""])[0], "content"));
    const ogImage = attr((head.match(/<meta property="og:image"[^>]*>/) || [""])[0], "content");
    const ogW = attr((head.match(/<meta property="og:image:width"[^>]*>/) || [""])[0], "content") || "1200";
    const ogH = attr((head.match(/<meta property="og:image:height"[^>]*>/) || [""])[0], "content") || "630";
    let art = (src.match(/<article[\s\S]*?<\/article>/) || [""])[0];
    art = cleanAttrs(art).replace(/<!--[\s\S]*?-->/g, "");
    const h1Raw = (art.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || c.title;
    const title = txt(h1Raw.replace(/<br\s*\/?>/g, " "));
    const kwm = src.match(/"keywords":"([^"]+)"/);
    const rich = /<details/.test(art);
    let cover, direct = "", body = "", faqs = [], ctaH = "", ctaP = "", nextH = "", nextP = "", links = [];
    if (rich) {
      let fig = (art.match(/<figure[\s\S]*?<\/figure>/) || [""])[0];
      if (fig && art.indexOf(fig) > art.indexOf("<aside")) fig = "";
      cover = fig ? imgParts(fig.match(/<img[^>]*>/)[0], title) : { src: c.img, srcset: "", w: c.w, h: c.h, alt: c.alt || title };
      let rest = fig ? art.slice(art.indexOf(fig) + fig.length) : art.slice(art.indexOf("</h1>") + 5);
      const sa = rest.match(/<aside[\s\S]*?<\/aside>/)[0];
      direct = txt((sa.match(/<p[^>]*>([\s\S]*?)<\/p>/g) || [])[1] || "");
      rest = rest.replace(sa, "");
      const asides = [...rest.matchAll(/<aside[\s\S]*?<\/aside>/g)].map((m) => m[0]);
      if (asides[0]) { ctaH = txt((asides[0].match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || ""); ctaP = txt(asides[0].replace(/<h2[\s\S]*?<\/h2>/, "").replace(/<div[\s\S]*?<\/div>/, "")); }
      if (asides[1]) { nextH = txt((asides[1].match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || ""); nextP = txt((asides[1].match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1] || ""); }
      rest = rest.replace(/<aside[\s\S]*?<\/aside>/g, "");
      const nav = rest.match(/<nav>\s*<h2>Related Guides<\/h2>[\s\S]*?<\/nav>/);
      if (nav) { links = [...nav[0].matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => ({ href: m[1], text: txt(m[2]) })); rest = rest.replace(nav[0], ""); }
      const fq = rest.match(/<section id="faqs">[\s\S]*?<\/section>/);
      if (fq) {
        faqs = [...fq[0].matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => [txt(m[1]), txt(m[2])]);
        rest = rest.replace(fq[0], "");
      }
      rest = rest.replace(/<nav aria-label="Contents">[\s\S]*?<\/nav>/, "");
      rest = rest.replace(/<div>By BookAShoot<\/div>/, "").replace(/<div>\s*By [^<]*<\/div>/, "");
      rest = rest.replace(/<p>[A-Z][A-Z ,&'-]{8,}<\/p>/, "").replace(/<h1[\s\S]*?<\/h1>/, "");
      body = rest;
    } else {
      const hdr = art.match(/<header>[\s\S]*?<\/header>/)[0];
      cover = imgParts(hdr.match(/<img[^>]*>/)[0], title);
      let rest = art.slice(art.indexOf(hdr) + hdr.length);
      const cut = rest.search(/<div>\s*<div>\s*<div>\s*<h2>More from the journal/);
      rest = cut > 0 ? rest.slice(0, cut) : rest;
      rest = rest.replace(/^\s*<div>\s*<div>/, "").replace(/<\/div>\s*<\/div>\s*$/, "");
      // quick answer callout becomes the page's quick-answer box
      const qa = rest.match(/<div>\s*<b>Quick answer<\/b>\s*<p>([\s\S]*?)<\/p>\s*<\/div>/);
      if (qa) { direct = txt(qa[1]); rest = rest.replace(qa[0], ""); }
      else { const p1 = rest.match(/<p>([\s\S]*?)<\/p>/); direct = txt(p1[1]); rest = rest.replace(p1[0], ""); }
      rest = rest.replace(/<div>\s*<span>This article is editorial guidance[\s\S]*?<\/div>/, "");
      rest = rest.replace(/<div>\s*<b>([^<]+)<\/b>\s*<p>([\s\S]*?)<\/p>\s*<\/div>/g, '<aside class="ar-callout"><b>$1</b><p>$2</p></aside>');
      body = rest;
    }
    // shared clean-up: ids on h2, table wrappers, figure captions without the attribution span
    body = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, t) => `<h2 id="${slugId(txt(t))}">${t}</h2>`);
    body = body.replace(/<h2 id="[^"]*" id="/g, '<h2 id="');
    body = body.replace(/<table/g, '<div class="ar-tablewrap"><table').replace(/<\/table>/g, "</table></div>");
    body = body.replace(/\s*<span>Client photo \(website\)<\/span>/g, "");
    body = body.replace(/ sizes="[^"]*"/g, ' sizes="(max-width: 760px) 100vw, 720px"');
    body = body.replace(/<section[^>]*>/g, "").replace(/<\/section>/g, "");
    body = body.replace(/<div>\s*<\/div>/g, "");
    body = body.replace(/<div>\s*(<div class="ar-tablewrap">[\s\S]*?<\/table><\/div>)\s*<\/div>/g, "$1");
    body = body.replace(/\n{2,}/g, "\n").trim();
    const h2s = [...body.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((m) => [m[1], txt(m[2])]);
    const wc = txt(body).split(" ").length + txt(faqs.map((f) => f.join(" ")).join(" ")).split(" ").length;
    const date = c.date ? `${c.date.slice(-4)}-${MON[c.date.slice(0, 3)]}-${c.date.match(/ (\d+),/)[1].padStart(2, "0")}` : FALLBACK_DATE[slug];
    const cat = CAT[slug];
    return {
      old: true, slug, cat, title, seoTitle: title0, desc, kw: kwm ? kwm[1] : title, short: title, direct, bodyHtml: body, h2s, faqs, cover, ogImage, ogW, ogH,
      ctaH, ctaP, nextH, nextP, date, mins: Math.max(3, Math.round(wc / 210)), alt: cover.alt,
      cardImg: { src: c.img, w: c.w || cover.w, h: c.h || cover.h, alt: c.alt || title },
      links: links.length ? links : DEFAULT_LINKS[cat].map((href) => ({ href, text: "" })), oi: idx,
    };
  });
}
module.exports = { load };
