/* Builds the 30 guide articles (marketing-site/guides/<slug>.html) and the article section of the Guides hub.
   Source copy: scripts/data/articles-source.json (from the editorial pack). Metadata: scripts/data/articles-meta.js.
   Run: node scripts/generate-articles.js  (then the usual generate-city-pages / update-lastmod steps). */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const SITE = path.join(ROOT, "marketing-site");
const SRC = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "articles-source.json"), "utf8"));
const META = require("./data/articles-meta.js");
const CATS = META.CATS;
const IMG = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "article-images.json"), "utf8"));
const TILE_ALTS = [
  "A bride and groom smiling close together in traditional wedding outfits", "A couple laughing together at their wedding in traditional outfits", "A videographer filming with a camera rig and monitor",
  "An open photo album with couple portraits", "A calculator, coins, a notebook and a pen on a desk", "A couple posing by a lake with mountains behind them",
  "A woman smiling with turmeric on her face and hands at a haldi ceremony", "A checklist on a clipboard with a pen", "An expectant mother in a soft gown holding her belly",
  "A sleeping newborn in a knitted bear hat with a teddy bear", "A laughing baby in a straw hat", "A girl in a princess outfit with a birthday cake and balloons",
  "A family of four hugging outdoors", "A couple embracing at sunset", "A speaker on stage in front of an audience at a corporate event",
  "Headphones on an orange backdrop for a product shoot", "A woman in an orange blazer and sunglasses for a fashion shoot", "A plated salmon dish with greens",
  "A modern house with a swimming pool at dusk", "A smiling man in a suit for a professional headshot", "A smartphone on a gimbal filming a sunset reel",
  "A professional DSLR camera", "Video editing on a monitor in a studio", "A phone showing map pins for photographers nearby",
  "A close-up of a professional camera lens", "A notepad with a tick-box checklist and a pen", "A laptop showing a photographer's portfolio gallery",
  "Three wooden blocks with one, two and three stars", "Hands typing on a laptop showing a photo gallery", "A photographer shooting an event under colourful lights",
];
const TILES = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "article-tiles.json"), "utf8"));
const HERO = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "hero-images.json"), "utf8"));
const HOST = "https://bookashoot.online";
const LOGIN = "https://www.bookashoot.online/login";
const PUBLISHED = "2027-01-02";
const MODIFIED = "2027-01-02";
const AV = "v=12"; // articles.css / articles.js version

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clean = (s) => s.replace(/\bcrews\b/g, "teams").replace(/\bcrew\b/gi, (m) => (m[0] === "C" ? "Team" : "team")).replace(/--/g, "\u2013").replace(/\s+/g, " ").trim();
const sentences = (t) => t.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g).map((x) => x.trim()).filter(Boolean);
const words = (t) => t.split(/\s+/).filter(Boolean).length;

// split long paragraphs at sentence boundaries so phones get short blocks
function paras(text) {
  const ss = sentences(clean(text));
  const out = [];
  let cur = "";
  for (const s of ss) {
    if (cur && (cur + " " + s).length > 330) { out.push(cur); cur = s; } else cur = cur ? cur + " " + s : s;
  }
  if (cur) out.push(cur);
  return out.map((p) => `<p>${esc(p)}</p>`).join("\n");
}

function fitMeta(pool) {
  // whole sentences only: take them in order, skipping any that would overflow, until the text sits in the 150-158 range
  let m = "";
  for (const s of pool) {
    const t = (m + " " + s).trim();
    if (t.length <= 158) m = t;
    if (m.length >= 150) break;
  }
  if (m.length < 150) { // last resort: cut the next sentence at a word boundary
    const rest = pool.find((s) => !m.includes(s));
    if (rest) { let t = (m + " " + rest).trim().slice(0, 157); t = t.slice(0, t.lastIndexOf(" ")).replace(/[,;:\-]+$/, ""); m = t + "."; }
  }
  return m;
}
function fitTitle(h1) {
  const withBrand = `${h1} | Book A Shoot`;
  if (withBrand.length <= 60) return withBrand;
  if (h1.length <= 60) return h1;
  return h1.slice(0, 59).replace(/\s+\S*$/, "");
}

// site chrome is taken from an existing guide so header, footer and scripts always match the rest of the site
const TPL = fs.readFileSync(path.join(__dirname, "data", "old-guides", "dslr-reels-guide.html"), "utf8");
const headLinks = (TPL.match(/<link rel="(?:icon|apple-touch-icon|preload)"[^>]*>/g) || []).join("\n");
const bodyStart = TPL.indexOf("<body");
const chromeTop = TPL.slice(bodyStart, TPL.indexOf("<main")).replace(/<body[^>]*>/, '<body class="is-inner ar-page">');
const chromeBottom = TPL.slice(TPL.indexOf("<footer class=\"ftr\">"));

const LONG_DIR = path.join(__dirname, "data", "articles-long");
const LONG = {};
fs.readdirSync(LONG_DIR).filter((f) => f.endsWith(".js")).sort().forEach((f) => {
  const m = require(path.join(LONG_DIR, f));
  for (const [k, v] of Object.entries(m)) { const c = LONG[k] || (LONG[k] = { sections: [], faqs: [] }); c.sections.push(...(v.sections || [])); c.faqs.push(...(v.faqs || [])); }
});
const longOf = (slug) => LONG[slug] || { sections: [], faqs: [] };
// [[label|/internal-path]] and [[label|https://external]] markup inside long-form copy
const mark = (t, slug) => esc(t).replace(/\[\[(.+?)\|(.+?)\]\]/g, (m, label, href) => {
  href = href.replace(/&amp;/g, "&");
  if (/^https?:/.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
  if (!exists(href)) throw new Error(`long copy ${slug}: internal link does not exist: ${href}`);
  return `<a href="${href}">${label}</a>`;
});
const slugId = (h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
const exists = (r) => r === "/photographers/locations" || fs.existsSync(path.join(SITE, r.replace(/^\//, "") + ".html"));
const LABELS = {
  "/wedding-photography": "Wedding photography", "/photographers/wedding/hyderabad": "Wedding photographers in Hyderabad", "/photographers/wedding/bengaluru": "Wedding photographers in Bengaluru",
  "/photographers/wedding/vijayawada": "Wedding photographers in Vijayawada", "/services/wedding-ceremony": "Wedding ceremony coverage", "/candid-photography": "Candid photography", "/wedding-cinematography": "Wedding cinematography",
  "/event-videography": "Event videography", "/how-it-works": "How it works", "/why-choose-us": "Why choose Book A Shoot", "/how-to-book": "How to book", "/pre-wedding-photography": "Pre-wedding photography",
  "/photographers/pre-wedding/hyderabad": "Pre-wedding photographers in Hyderabad", "/photographers/pre-wedding/bengaluru": "Pre-wedding photographers in Bengaluru", "/services/engagement": "Engagement photography",
  "/services/haldi": "Haldi photography", "/services/mehendi": "Mehendi photography", "/services/sangeet": "Sangeet photography", "/services/reception": "Reception photography",
  "/maternity-photography": "Maternity photography", "/photographers/maternity/hyderabad": "Maternity photographers in Hyderabad", "/newborn-photography": "Newborn photography", "/photographers/baby/hyderabad": "Baby photographers in Hyderabad",
  "/services/naming-ceremony": "Naming ceremony photography", "/birthday-photography": "Birthday photography", "/photographers/birthday/hyderabad": "Birthday photographers in Hyderabad", "/services/get-together": "Get-together photography",
  "/services/housewarming": "Housewarming photography", "/corporate-event-photography": "Corporate event photography", "/photographers/corporate/hyderabad": "Corporate photographers in Hyderabad", "/photographers/corporate/bengaluru": "Corporate photographers in Bengaluru",
  "/product-photography": "Product photography", "/photographers/product/hyderabad": "Product photographers in Hyderabad", "/photographers/product/bengaluru": "Product photographers in Bengaluru", "/camreels/product": "CamReels for products",
  "/fashion-photography": "Fashion photography", "/camreels/brand": "CamReels for brands", "/services/food-photography": "Food photography", "/services/real-estate": "Real estate photography", "/camreels/content-creators": "CamReels for content creators",
  "/camreels": "CamReels", "/camreels/hyderabad": "CamReels in Hyderabad", "/guides/dslr-reels-guide": "DSLR reels explained", "/guides/how-to-plan-a-month-of-reels-for-one-shoot": "Plan a month of reels from one shoot",
  "/guides/what-to-confirm-before-booking-a-monthly-reel-package": "What to confirm before booking a monthly reel package", "/photographers": "Photographers by city", "/photographers/locations": "All locations", "/photographers/hyderabad": "Photographers in Hyderabad",
  "/services": "All services", "/contact": "Contact us", "/about": "About Book A Shoot", "/how-to-select-the-best-photographer": "How to select the best photographer", "/custom-event-photography": "Custom event photography", "/services/custom-event": "Custom event coverage",
};

const ARTS = SRC.map((a, i) => {
  const m = META[i];
  const title = clean(a.title);
  const direct = clean(a.direct);
  const secs = { practical: clean(a.practical), check: clean(a.check), expert: clean(a.expert) };
  const wc = words(direct) + words(secs.practical) + words(secs.check) + words(secs.expert) + 160 + (() => { const L = longOf(m.slug); return words((L.sections || []).map((x) => (x.p || []).concat(x.ul || [], x.p2 || []).join(" ")).join(" ") + " " + (L.faqs || []).map((f) => f.join(" ")).join(" ")); })();
  const heroKey = (m.cover.match(/^weddings\/([a-z]\d\d)$/) || [])[1];
  let alt = m.coverAlt;
  if (heroKey) {
    const set = { w: "wedding", p: "prewedding", h: "haldi", m: "maternity", b: "baby" }[heroKey[0]];
    const hit = (HERO[set] || []).find((x) => x.k === heroKey);
    alt = hit ? hit.alt : `Cover image for ${title}`;
  }
  alt = TILE_ALTS[i];
  return { ...m, i, title, kw: a.kw, direct, secs, next: clean(a.next), alt, seoTitle: m.seoTitle || fitTitle(title), desc: m.desc || fitMeta(sentences(direct).concat(sentences(secs.practical), sentences(secs.check))), mins: Math.max(3, Math.round(wc / 210)) };
});

// publication dates: the 30 new guides are spread over 31 Dec 2026, 1 Jan 2027 and 2 Jan 2027; only the 2 Jan ones carry the "New" tag
const NEW_DATES = ["2027-01-02", "2027-01-01", "2026-12-31"];
ARTS.forEach((a) => { a.date = NEW_DATES[a.i % 3]; a.isNew = a.date === "2027-01-02"; });
const OLD = require("./lib-old-guides.js").load();
const ALL = ARTS.concat(OLD).map((a, k) => ({ a, k })).sort((x, y) => (y.a.date > x.a.date ? 1 : y.a.date < x.a.date ? -1 : x.k - y.k)).map((x) => x.a);
const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fmtShort = (d) => `${+d.slice(8)} ${MONS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const fmtLong = (d) => `${+d.slice(8)} ${MONL[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// each article has a designed cover tile (scripts/data/article-tiles.json); cut from the supplied 30-image guide sheet
const tile = (a, eager) => {
  if (a.old) {
    const c = eager ? a.cover : a.cardImg;
    const set = eager && c.srcset ? ` srcset="${c.srcset}" sizes="(max-width: 900px) 100vw, 460px"` : "";
    return `<img src="${c.src}"${set} width="${c.w}" height="${c.h}" alt="${esc(c.alt)}"${eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"'}>`;
  }
  const d = TILES[a.slug];
  return `<img src="/assets/img/opt/articles/${a.slug}.webp?v=2" width="${d.w}" height="${d.h}" alt="${esc(a.alt)}"${eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"'}>`;
};
const imgTag = (cover, sizes, alt, eager, cls = "") => {
  const d = IMG[cover];
  const set = d.v.map((n) => `/assets/img/opt/${cover}-${n}w.webp ${n}w`).concat([`/assets/img/opt/${cover}.webp ${d.w}w`]).join(", ");
  return `<img${cls ? ` class="${cls}"` : ""} src="/assets/img/opt/${cover}${d.v.includes(960) ? "-960w" : ""}.webp" srcset="${set}" sizes="${sizes}" width="${d.w}" height="${d.h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"'}>`;
};

const FAQ_STD = [
  ["What should I compare first?", "Start with the actual requirement, relevant work samples, availability and written deliverables. Avoid choosing from a headline price or a single highlight image."],
  ["What information should I confirm in writing?", "Confirm the scope, schedule, people responsible, total price, exclusions, payment terms, cancellation or change process and delivery expectations."],
  ["How does this relate to Book A Shoot?", "Book A Shoot helps customers describe a shoot requirement and connect with relevant professionals. The customer should verify the final scope and terms directly."],
];

function related(a) {
  const me = ALL.indexOf(a);
  const same = ALL.filter((x) => x.cat === a.cat && x.slug !== a.slug);
  const pos = same.findIndex((x) => ALL.indexOf(x) > me);
  const rot = pos < 0 ? same : [...same.slice(pos), ...same.slice(0, pos)];
  const others = ALL.filter((x) => x.cat !== a.cat);
  const pick = rot.slice(0, 3).concat(others[(me * 7) % others.length]);
  return pick.filter(Boolean).slice(0, 4);
}

const card = (a, lazy = true) => `<a class="ar-card" href="/guides/${a.slug}"><span class="ar-card__media">${tile(a, false)}</span><span class="ar-card__body"><span class="ar-card__cat">${esc(CATS[a.cat].label)}</span><span class="ar-card__title">${esc(a.title)}</span><span class="ar-card__meta">${a.mins} min read</span></span></a>`;

function page(a) {
  const url = `${HOST}/guides/${a.slug}`;
  const cat = CATS[a.cat];
  const ogImg = a.old ? a.ogImage : `${HOST}/assets/img/og/articles/${a.slug}.jpg?v=2`;
  const ogW = a.old ? a.ogW : "1200", ogH = a.old ? a.ogH : "630";
  const sec = a.secs || {};
  const first = (t) => sentences(t)[0];
  const glance = a.old ? [] : [first(sec.practical), first(sec.check), first(sec.expert)].filter(Boolean);
  const LG = longOf(a.slug);
  const faq = a.old ? (a.faqs.length ? [[`${a.title.replace(/\?$/, "")}? The short answer`, a.direct]].concat(a.faqs) : [[`${a.title.replace(/\?$/, "")}? The short answer`, a.direct]].concat(FAQ_STD)) : [[`${a.title.replace(/\?$/, "")}? The short answer`, a.direct]].concat(LG.faqs || [], FAQ_STD);
  const lgHtml = (LG.sections || []).map((x) => `<h2 id="${slugId(x.h)}">${esc(x.h)}</h2>\n        ${(x.p || []).map((t) => `<p>${mark(t, a.slug)}</p>`).join("\n        ")}${x.ul ? `\n        <ul>${x.ul.map((t) => `<li>${mark(t, a.slug)}</li>`).join("")}</ul>` : ""}${(x.p2 || []).map((t) => `\n        <p>${mark(t, a.slug)}</p>`).join("")}`).join("\n        ");
  const lgText = (LG.sections || []).map((x) => (x.p || []).concat(x.ul || [], x.p2 || []).join(" ")).join(" ").replace(/\[\[(.+?)\|.+?\]\]/g, "$1");
  const links = a.old ? a.links.filter((l) => exists(l.href)).map((l) => l.href) : a.links.filter(exists);
  const oldLabel = {}; if (a.old) a.links.forEach((l) => { if (l.text) oldLabel[l.href] = l.text; });
  const toc = a.old
    ? [["quick", "Quick answer"]].concat(a.h2s.map((h) => [h[0], h[1]]), [["faq", "Questions readers commonly ask"], ["next", "Next step"]])
    : [["quick", "Quick answer"], ["decision", "The practical decision"], ["check", "What to check before you commit"], ["expert", "The expert perspective and next steps"]].concat((LG.sections || []).map((x) => [slugId(x.h), x.h]), [["faq", "Questions readers commonly ask"], ["next", "Next step"]]);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting", "@id": `${url}#article`, headline: a.title, description: a.desc, mainEntityOfPage: { "@id": `${url}#webpage` }, url,
        image: { "@type": "ImageObject", url: ogImg, width: 1200, height: 630 }, datePublished: a.date, dateModified: a.date, inLanguage: "en-IN",
        author: { "@type": "Organization", "@id": `${HOST}/#organization`, name: "Book A Shoot" }, publisher: { "@id": `${HOST}/#organization` },
        articleSection: cat.label, keywords: [a.kw, a.short].join(", "), wordCount: a.old ? words(a.direct + " " + a.bodyHtml.replace(/<[^>]+>/g, " ")) : words(a.direct + " " + sec.practical + " " + sec.check + " " + sec.expert + " " + lgText),
        about: { "@type": "Thing", name: a.kw }, isPartOf: { "@id": `${HOST}/guides#webpage` },
        speakable: { "@type": "SpeakableSpecification", cssSelector: [".ar-quick__text", ".ar-hero h1"] },
      },
      { "@type": "WebPage", "@id": `${url}#webpage`, url, name: a.seoTitle, description: a.desc, inLanguage: "en-IN", isPartOf: { "@id": `${HOST}/#website` }, primaryImageOfPage: { "@type": "ImageObject", url: ogImg }, breadcrumb: { "@id": `${url}#breadcrumb` } },
      { "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`, itemListElement: [["Home", "/"], ["Guides", "/guides"], [cat.label, null], [a.title, `/guides/${a.slug}`]].map((b, n) => { const o = { "@type": "ListItem", position: n + 1, name: b[0] }; if (b[1]) o.item = HOST + b[1]; return o; }) },
      { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: faq.map(([q, ans]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: ans } })) },
    ],
  };
  // the breadcrumb item without a URL (category) is not allowed by Google for the last items only; keep item for the category hub anchor
  ld["@graph"][2].itemListElement[2].item = `${HOST}/guides#${a.cat}`;
  const midCta = `<aside class="ar-cta" aria-label="Start your booking"><div><strong>Have your brief ready?</strong><p>Add your requirements, see your budget before you send, and customise it. Up to six verified professionals can respond. No platform fee.</p></div><div class="ar-cta__btns"><a class="btn" href="${LOGIN}">Book now</a><a class="btn btn--ghost" href="/how-to-book">How to book</a></div></aside>`;
  const chips = links.map((l) => `<a href="${l}">${esc(LABELS[l] || oldLabel[l] || l)}</a>`).join("");
  let oldProse = "";
  if (a.old) {
    const cta = a.ctaH ? `<aside class="ar-cta" aria-label="Start your booking"><div><strong>${esc(a.ctaH)}</strong><p>${esc(a.ctaP)}</p></div><div class="ar-cta__btns"><a class="btn" href="${LOGIN}">Book now</a><a class="btn btn--ghost" href="/how-to-book">How to book</a></div></aside>` : "";
    const parts = a.bodyHtml.split(/(?=<h2 )/);
    // standard call-to-action after the second section, the guide's own after the last one
    oldProse = parts.map((p, n) => (n === 2 && !a.ctaH ? midCta : "") + p).join("\n") + (parts.length < 3 && !a.ctaH ? midCta : "") + "\n" + (cta || "");
  }
  return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(a.seoTitle)}</title>
<meta name="description" content="${esc(a.desc)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta name="theme-color" content="#c2410c">
<meta name="author" content="Book A Shoot">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="Book A Shoot">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(a.seoTitle)}">
<meta property="og:description" content="${esc(a.desc)}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="${ogW}">
<meta property="og:image:height" content="${ogH}">
<meta property="og:image:alt" content="${esc(a.alt)}">
<meta property="og:locale" content="en_IN">
<meta property="article:published_time" content="${a.date}">
<meta property="article:modified_time" content="${a.date}">
<meta property="article:section" content="${esc(cat.label)}">
<meta property="article:tag" content="${esc(a.kw)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(a.seoTitle)}">
<meta name="twitter:description" content="${esc(a.desc)}">
<meta name="twitter:image" content="${ogImg}">
${headLinks}
<link rel="stylesheet" href="/assets/css/site.css?v=4c8f1d26">
<link rel="stylesheet" href="/assets/css/articles.css?${AV}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
${chromeTop}<div class="ar-progress" aria-hidden="true"><span></span></div>
<main id="main"><article class="ar" itemscope itemtype="https://schema.org/BlogPosting">
  <header class="ar-hero">
    <div class="ar-wrap ar-hero__grid">
      <div class="ar-hero__text">
      <nav class="ar-crumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/guides">Guides</a><span aria-hidden="true">/</span><a href="/guides#${a.cat}">${esc(cat.label)}</a></nav>
      <p class="ar-chip">${esc(cat.label)}</p>
      <h1 itemprop="headline">${esc(a.title)}</h1>
      <ul class="ar-meta"><li>By <b>Book A Shoot Editorial Team</b></li><li>${a.mins} min read</li><li>Published <time datetime="${a.date}" itemprop="datePublished">${fmtLong(a.date)}</time></li></ul>
      </div>
      <figure class="ar-cover">${tile(a, true)}</figure>
    </div>
  </header>

  <div class="ar-wrap ar-layout">
    <div class="ar-main">
      <details class="ar-toc ar-toc--m"><summary>In this article</summary><ol>${toc.map(([id, l]) => `<li><a href="#${id}">${l}</a></li>`).join("")}</ol></details>

      <section id="quick" class="ar-quick" aria-labelledby="quick-h"><p class="ar-quick__label" id="quick-h">Quick answer</p><p class="ar-quick__text">${esc(a.direct)}</p></section>

      ${glance.length ? `<section class="ar-glance" aria-label="At a glance"><p class="ar-glance__label">At a glance</p><ul>${glance.map((g) => `<li>${esc(g)}</li>`).join("")}</ul></section>` : ""}

      <div class="ar-prose">
        ${a.old ? oldProse : `<h2 id="decision">The practical decision</h2>
        ${paras(sec.practical)}
        ${midCta}
        <h2 id="check">What to check before you commit</h2>
        ${paras(sec.check)}
        <h2 id="expert">The expert perspective and next steps</h2>
        ${paras(sec.expert)}
        ${lgHtml}`}
      </div>

      <section id="faq" class="ar-faq" aria-labelledby="faq-h"><h2 id="faq-h">Questions readers commonly ask</h2>
        ${faq.map(([q, ans], n) => `<details${n === 0 ? " open" : ""}><summary>${esc(q)}</summary><p>${esc(ans)}</p></details>`).join("\n")}
      </section>

      <section id="next" class="ar-next" aria-labelledby="next-h"><h2 id="next-h">${a.old && a.nextH ? esc(a.nextH) : "Next step"}</h2><p>${esc(a.old ? (a.nextP || "Send one clear request with your requirements and budget, review the responses, and confirm the final scope and terms with the professional before you pay.") : a.next)}</p>
        <div class="ar-next__btns"><a class="btn" href="${LOGIN}">Start my request</a><a class="btn btn--ghost" href="/how-it-works">See how it works</a></div>
        <p class="ar-note">Zero commission and no platform fee. You pay the professional directly. Confirm the final scope, price and terms in writing with the professional before you pay.</p>
      </section>

      ${chips ? `<section class="ar-links" aria-labelledby="ar-links-h"><h2 id="ar-links-h">Related pages on Book A Shoot</h2><div class="ar-chips">${chips}</div></section>` : ""}

      <section class="ar-about" aria-label="About this guide"><p><b>About this guide.</b> Written by the Book A Shoot editorial team for customers choosing photography and videography services. It explains what to ask and compare; it does not promise a price, an outcome or availability, which vary by professional, date and city. Last reviewed on 2 January 2027.</p></section>
    </div>

    <aside class="ar-aside" aria-label="Article tools">
      <nav class="ar-toc ar-toc--d" aria-label="On this page"><p class="ar-aside__h">On this page</p><ol>${toc.map(([id, l]) => `<li><a href="#${id}">${l}</a></li>`).join("")}</ol></nav>
      <div class="ar-box"><p class="ar-aside__h">Book within your budget</p><p>Any range works. Add your requirements, see the budget before you send, customise it, and we match your best six.</p><a class="btn btn--sm" href="${LOGIN}">Book now</a></div>
      <div class="ar-share"><p class="ar-aside__h">Share</p><a href="https://wa.me/?text=${encodeURIComponent(a.title + " " + url)}" target="_blank" rel="noopener">WhatsApp</a><button type="button" data-copy="${url}">Copy link</button></div>
    </aside>
  </div>

  <section class="ar-more" aria-labelledby="more-h"><div class="ar-wrap"><div class="ar-more__head"><h2 id="more-h">Keep reading</h2><a class="link-arrow" href="/guides">All guides</a></div><div class="ar-cards">${related(a).map((x) => card(x)).join("")}</div></div></section>
</article></main>
${chromeBottom.replace("</body>", `<script src="/assets/js/articles.js?${AV}" defer></script></body>`)}`;
}

const outDir = path.join(SITE, "guides");
let n = 0;
for (const a of ALL) { fs.writeFileSync(path.join(outDir, a.slug + ".html"), page(a)); n += 1; }

// ---- hub block on /guides: newest first, above the older guides ------------------------------------------------------
const hubPath = path.join(SITE, "guides.html");
let hub = fs.readFileSync(hubPath, "utf8");
const hubCard = (x) => card(x).replace('<a class="ar-card"', `<a data-cat="${x.cat}" class="ar-card"`).replace('<span class="ar-card__meta">', `<span class="ar-card__meta">${x.isNew ? '<span class="ar-new">New</span> ' : ""}${fmtShort(x.date)} &middot; `);
const block = `<!--ARTICLES-START-->
<section class="ar-hub" aria-labelledby="ar-hub-h"><div class="ar-wrap">
  <div class="ar-hub__head"><h2 id="ar-hub-h">Choose, compare and book the right professional</h2><p>${ALL.length} practical guides for weddings, family milestones, business shoots, CamReels and booking within your budget.</p>
  <div class="ar-hub__nav" role="group" aria-label="Filter guides by topic"><button type="button" data-filter="all" aria-pressed="true">All ${ALL.length}</button>${Object.entries(CATS).map(([k, c]) => `<button type="button" data-filter="${k}" aria-pressed="false">${esc(c.label)}</button>`).join("")}</div></div>
  <div class="ar-cards ar-cards--hub" data-hub-grid>${ALL.map(hubCard).join("")}</div>
</div></section>
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "Book A Shoot customer guides", numberOfItems: ALL.length, itemListElement: ALL.map((x, n) => ({ "@type": "ListItem", position: n + 1, url: `${HOST}/guides/${x.slug}`, name: x.title })) }).replace(/</g, "\\u003c")}</script>
<!--ARTICLES-END-->`;
// the earlier guides now live in the same grid, so the old separate listing is removed
const gl0 = hub.indexOf('<section class="gl">');
if (gl0 >= 0) {
  let depth = 0, gl1 = gl0; const re = /<\/?section\b/g; re.lastIndex = gl0; let mm;
  while ((mm = re.exec(hub))) { if (mm[0] === "<section") depth++; else { depth--; if (depth === 0) { gl1 = hub.indexOf(">", mm.index) + 1; break; } } }
  hub = hub.slice(0, gl0) + "<!--GL-REMOVED-->" + hub.slice(gl1);
}
if (/<!--ARTICLES-START-->/.test(hub)) hub = hub.replace(/<!--ARTICLES-START-->[\s\S]*<!--ARTICLES-END-->/, () => block);
else hub = hub.replace("<!--GL-REMOVED-->", () => block);
hub = hub.replace("<!--GL-REMOVED-->", "");
hub = hub.replace(/<link rel="stylesheet" href="\/assets\/css\/articles\.css[^>]*>\n?/, "");
hub = hub.replace("</head>", () => `<link rel="stylesheet" href="/assets/css/articles.css?${AV}">\n</head>`);
hub = hub.replace(/<script src="\/assets\/js\/articles\.js[^>]*><\/script>/, "");
hub = hub.replace("</body>", () => `<script src="/assets/js/articles.js?${AV}" defer></script></body>`);
fs.writeFileSync(hubPath, hub);
console.log(`generate-articles: ${n} articles written, hub updated.`);
module.exports = { ARTS, ALL };
