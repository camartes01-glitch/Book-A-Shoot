#!/usr/bin/env node
/**
 * Builds the city pages of the marketing site from live Camartes data. Runs after `expo export`, before the overlay.
 *
 * Data (public, anonymous):
 *   GET https://api.camartes.com/api/public/member-cities       the towns where members are registered
 *   GET https://api.camartes.com/api/public/city-professionals  per town: how many verified photographers and
 *                                                               videographers, plus a few short taglines
 * No name, picture, contact or id is ever read or shown. The "profiles" on the pages are blurred cards.
 *
 * Output goes to generated-site/ (git-ignored). overlay-marketing-site.js copies it over dist/ after marketing-site/.
 *   - a page for every town that has none yet: photographers, and where verified people exist: wedding,
 *     pre-wedding, videographers and CamReels
 *   - the same blurred "handpicked" block added to the city pages that already exist
 *   - the live map added to the home page and the /photographers page, plus /photographers-near-me
 * A page for a craft in a town is only written when the data says verified people of that craft work there.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "marketing-site");
const OUT = path.join(ROOT, "generated-site");
const SNAPSHOT = path.join(ROOT, "scripts", "data", "member-cities.snapshot.json");
const API = "https://api.camartes.com/api/public";
const LOGIN = "https://www.bookashoot.online/login";
const HOST = "https://www.bookashoot.online";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugOf = (name) =>
  String(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const read = (p) => fs.readFileSync(p, "utf8");
// Pages built entirely by the generator use a trimmed copy of site.css (scripts/build-lite-css.js)
const LITE = path.join(SRC, "assets", "css", "site-lite.css");
const liteVer = fs.existsSync(LITE) ? require("crypto").createHash("md5").update(fs.readFileSync(LITE)).digest("hex").slice(0, 8) : null;
// Every generated hero gets the same two things: a "How to book" button and the one-line story.
const STORY = "No endless scrolling through hundreds of profiles. Share your requirements and budget once, and we match your best six in minutes.";
const withStory = (text) => text.replace(/<div class="ct-hero__row">(.*?)<\/div>/s, (m, inner) =>
  `<div class="ct-hero__row">${inner}${inner.includes('href="/how-to-book"') ? "" : '<a class="ct-btn ct-btn--ghost" href="/how-to-book">How to book</a>'}</div><p class="ct-hero__story">${STORY}</p>`);
const write = (rel, text) => {
  if (text.includes('class="ct-hero__row"') && !text.includes("ct-hero__story")) text = withStory(text);
  if (liteVer && text.includes('<main id="main" class="ct">')) text = text.replace(/\/assets\/css\/site\.css\?v=[0-9a-f]+/, `/assets/css/site-lite.css?v=${liteVer}`);
  const full = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
};
const exists = (rel) => fs.existsSync(path.join(SRC, rel));

// Pan-India keyword framework (two keyword PDFs): 36 states and UTs, 18 priority cities, 500 places, 20 phrases each.
const ED = require("./data/city-editorial.js");
const LOC = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "locations.json"), "utf8"));
const locBySlug = new Map(LOC.locations.map((l) => [l.slug, l]));
for (const c of LOC.cities) if (!locBySlug.has(c.slug)) locBySlug.set(c.slug, { name: c.name, state: c.state, slug: c.slug });
const stateSlugOf = (name) => slugOf(name);

async function getJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function loadData() {
  let cities = [];
  try {
    cities = (await getJson(API + "/member-cities")).cities || [];
    if (cities.length) {
      fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
      fs.writeFileSync(SNAPSHOT, JSON.stringify({ cities }, null, 0));
    }
  } catch (e) {
    console.log("generate-city-pages: live town list unavailable (" + e.message + "), using the saved copy.");
  }
  if (!cities.length && fs.existsSync(SNAPSHOT)) cities = JSON.parse(read(SNAPSHOT)).cities || [];
  let pros = [];
  try {
    // CITY_PROS_FILE lets the pages be tried with sample numbers before the live endpoint is deployed
    pros = process.env.CITY_PROS_FILE ? JSON.parse(read(process.env.CITY_PROS_FILE)).cities : (await getJson(API + "/city-professionals")).cities || [];
  } catch (e) {
    console.log("generate-city-pages: no professional counts yet (" + e.message + "). Only town pages will be built.");
  }
  const byName = new Map(pros.map((p) => [p.name, p]));
  const seen = new Set();
  const list = [];
  for (const c of cities) {
    const slug = slugOf(c.name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    list.push({ name: c.name, lat: c.lat, lon: c.lon, slug, photo: (byName.get(c.name) || {}).photography || null, video: (byName.get(c.name) || {}).videography || null });
  }
  // A town with verified people that the town list does not have yet still gets pages
  for (const p of pros) {
    const slug = slugOf(p.name);
    if (!seen.has(slug)) {
      seen.add(slug);
      list.push({ name: p.name, lat: p.lat, lon: p.lon, slug, photo: p.photography || null, video: p.videography || null });
    }
  }
  return { list, haveCounts: pros.length > 0 };
}

const km = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

/* ---------- page types ---------- */
const TYPES = {
  hub: {
    dir: "photographers", craft: "photo", label: "photographers", one: "photographer",
    title: (c) => `Best Photographers in ${c}`,
    h1: (c) => `Best Photographers in <em>${esc(c)}</em>`,
    hand: (c) => `Photographers near you in ${c}`,
    desc: (c, n) => `Looking for the best photographers in ${c}? Tell us your shoot and budget once. We handpick verified ${c} photographers for you. No platform fee.`,
    img: "heroes/photographers", og: "heroes/photographers.jpg", cta: "Start booking: find my photographer",
    pitch: (c) => `Weddings, pre-wedding shoots, birthdays, baby shoots, corporate events: ${c} has verified photographers ready for all of it. You pick the shoot and the budget. We do the hunting.`,
  },
  wedding: {
    dir: "photographers/wedding", craft: "photo", label: "wedding photographers", one: "wedding photographer",
    title: (c) => `Best Wedding Photographers in ${c}`,
    h1: (c) => `Best Wedding Photographers in <em>${esc(c)}</em>`,
    hand: (c) => `Your big day in ${c}`,
    desc: (c) => `Best wedding photographers in ${c}: candid, traditional and cinematic. Tell us your wedding and budget once and we handpick verified studios. No platform fee.`,
    img: "heroes/photographers", og: "heroes/photographers.jpg", cta: "Start booking: find my wedding photographer",
    pitch: (c) => `Haldi, mehendi, sangeet, wedding, reception. Book every wedding event in ${c} in one request, and let us find the people who will do your story justice.`,
  },
  prewedding: {
    dir: "photographers/pre-wedding", craft: "photo", label: "pre-wedding photographers", one: "pre-wedding photographer",
    title: (c) => `Pre Wedding Photographers in ${c}`,
    h1: (c) => `Pre Wedding Shoot in <em>${esc(c)}</em>`,
    hand: (c) => `Before the big day, in ${c}`,
    desc: (c) => `Pre wedding shoot in ${c}: book a verified photographer for candid, cinematic or drone shoots. Share your budget and plan once. No platform fee.`,
    img: "services/engagement", og: "services/engagement.jpg", cta: "Start booking: find my pre-wedding photographer",
    pitch: (c) => `Two outfits, golden hour, one very nervous groom. Tell us the vibe and your budget and we match you with a verified ${c} photographer who gets it.`,
  },
  video: {
    dir: "videographers", craft: "video", label: "videographers", one: "videographer",
    title: (c) => `Best Videographers in ${c}`,
    h1: (c) => `Best Videographers in <em>${esc(c)}</em>`,
    hand: (c) => `Videographers near you in ${c}`,
    desc: (c) => `Best videographers in ${c} for weddings, events and reels. Hire a verified videographer near you: one request, up to six studios respond. No platform fee.`,
    img: "reels-videographer-desktop", og: "heroes/camreels.jpg", cta: "Start booking: find my videographer",
    pitch: (c) => `Wedding films, corporate videos, product shoots, reels. Verified ${c} videographers, matched to your budget and your story.`,
  },
  reels: {
    dir: "camreels", craft: "video", label: "reel videographers", one: "reel videographer",
    title: (c) => `Reels Shot on DSLR: Book Top Videographers in ${c}`,
    h1: (c) => `Reels shot on DSLR. Book top videographers from <em>${esc(c)}</em>`,
    hand: (c) => `CamReels in ${c}`,
    desc: (c) => `Reels shot on a DSLR with a gimbal, not a phone. Book a verified ${c} videographer for edited, ready-to-post reels. CamReels starting from ₹4,000.`,
    img: "reels-videographer-desktop", og: "heroes/camreels.jpg", cta: "Start booking: get my reels shot",
    pitch: (c) => `Phone clips are everywhere. A DSLR reel with a gimbal and a proper edit stops the scroll. Get yours shot and edited by a verified ${c} videographer, starting from ₹4,000.`,
  },
  haldi: {
    dir: "photographers/haldi", craft: "photo", label: "haldi photographers", one: "haldi photographer",
    title: (c) => `Best Haldi Photographers in ${c}`,
    h1: (c) => `Book Best Photographer for Haldi Ceremony in <em>${esc(c)}</em>`,
    hand: (c) => `Haldi vibes, ${c} edition`,
    desc: (c) => `Book the best photographer for haldi ceremony in ${c}. Top candid haldi photographers near you, verified on Camartes. Share your budget once. No platform fee.`,
    img: "heroes/photographers", og: "heroes/photographers.jpg", cta: "Start booking: find my haldi photographer",
    pitch: (c) => `Yellow hands, flying petals, relatives who cannot stop laughing. Tell us your haldi date and budget, and we match you with a verified ${c} photographer who shoots the chaos beautifully.`,
    searches: (c) => [`haldi photographer near me in ${c}`, `best haldi photographer in ${c}`, `top haldi photographers in ${c}`, `haldi ceremony photography ${c}`, `candid haldi photographer ${c}`],
  },
  maternity: {
    dir: "photographers/maternity", craft: "photo", label: "maternity photographers", one: "maternity photographer",
    title: (c) => `Best Maternity Photographers in ${c}`,
    h1: (c) => `Book Best Photographer for Maternity Shoot in <em>${esc(c)}</em>`,
    hand: (c) => `Glowing, in ${c}`,
    desc: (c) => `Book the best maternity photographer in ${c}. Top baby bump and couple shoot photographers near you, verified on Camartes. Share your budget once. No platform fee.`,
    img: "heroes/photographers", og: "heroes/photographers.jpg", cta: "Start booking: find my maternity photographer",
    pitch: (c) => `A small pause before everything changes. Tell us your date, the mood and your budget, and we match you with a gentle, verified ${c} photographer who makes you feel at ease.`,
    searches: (c) => [`maternity photographer near me in ${c}`, `best maternity photographer in ${c}`, `top maternity photographers in ${c}`, `baby bump photoshoot ${c}`, `pregnancy photoshoot ${c}`],
  },
  baby: {
    dir: "photographers/baby", craft: "photo", label: "baby shoot photographers", one: "baby shoot photographer",
    title: (c) => `Best Baby Shoot Photographers in ${c}`,
    h1: (c) => `Book Best Photographer for Baby Shoot in <em>${esc(c)}</em>`,
    hand: (c) => `Tiny humans, big smiles, ${c}`,
    desc: (c) => `Book the best baby shoot photographer in ${c}. Top newborn and baby photographers near you, verified on Camartes. Share your budget once. No platform fee.`,
    img: "heroes/photographers", og: "heroes/photographers.jpg", cta: "Start booking: find my baby photographer",
    pitch: (c) => `They are only this little once. Tell us the age, the mood and your budget, and we match you with a patient, verified ${c} photographer who is great with babies and families.`,
    searches: (c) => [`baby photographer near me in ${c}`, `best baby shoot photographer in ${c}`, `top newborn photographers in ${c}`, `baby photoshoot ${c}`, `newborn photoshoot ${c}`],
  },
};


TYPES.state = {
  dir: "photographers/state", craft: "photo", label: "photographers", one: "photographer",
  title: (c) => `Best Photographers in ${c}, India`,
  h1: (c) => `Best Photographers in <em>${esc(c)}</em>`,
  hand: (c) => `Find your photographer in ${c}`,
  desc: (c) => `Book a verified photographer in ${c}. Weddings, pre-wedding, maternity, baby shoots and videography. One request, zero commission.`,
  img: "heroes/photographers", og: "heroes/photographers.jpg", cta: "Start booking: find my photographer",
  pitch: (c) => `Weddings, pre-wedding shoots, engagements, birthdays, maternity, baby shoots and videography across ${c}. Tell us once and your request goes to the best verified photographers for your budget and location.`,
};

const CRAFT_LABEL = { photo: "Verified photographer", video: "Verified videographer" };

/* ---------- building blocks ---------- */
const arrow = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const pinSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.6" fill="currentColor"/></svg>';
const lockSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" stroke="currentColor" stroke-width="2"/></svg>';
const personSvg = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="24" r="11" fill="#FFF7ED"/><path d="M10 62c2-14 12-20 22-20s20 6 22 20Z" fill="#FFF7ED"/></svg>';

function moreTile(text) {
  return `<div class="ct-card ct-card--more"><strong>+ many more</strong><span>${text}</span><a class="ct-btn ct-btn--sm" href="${LOGIN}">Book them now</a></div>`;
}
function card(craft, city, tagline, who, noLink) {
  const line = tagline
    ? `<p class="ct-tag">&ldquo;${esc(tagline)}&rdquo;</p>`
    : `<p class="ct-tag ct-tag--plain">Handpicked for ${esc(city)} shoots. Say what you need and budget, and we line them up.</p>`;
  // `who` is a masked label from the Camartes API (first and last letters only) and whether it is a studio or a freelancer
  const kind = who && who.type === "studio" ? "studio" : who && who.type === "freelancer" ? "freelancer" : null;
  const badge = CRAFT_LABEL[craft];
  const nameBlock = who && who.name
    ? `<div class="ct-who"><span class="ct-mask">${esc(who.name)}</span><span class="ct-kind">${kind === "studio" ? "Studio" : "Freelancer"}</span></div>`
    : '<div class="ct-who" aria-hidden="true"><span class="ct-blur"></span><span class="ct-blur"></span></div>';
  const open = noLink ? '<article class="ct-card">' : `<a class="ct-card ct-card--link" href="${LOGIN}" aria-label="Sign in to book ${esc(city)} photographers">`;
  const close = noLink ? "</article>" : "</a>";
  return `${open}<div class="ct-card__top"><div class="ct-avatar">${personSvg}</div>${nameBlock}</div>
<span class="ct-badge">${lockSvg}${badge}</span>
<div class="ct-pin">${pinSvg}${esc(city)}</div>${line}
<div class="ct-lock">${lockSvg}<span>Full name and portfolio unlock when they accept your request.</span></div>${close}`;
}

// studios and freelancers alternate so both kinds show; the start point rotates by page so pages differ
function mixKinds(list, off) {
  const st = list.filter((x) => x.type === "studio"), fr = list.filter((x) => x.type !== "studio");
  const out = [];
  for (let i = 0; out.length < list.length; i += 1) { if (st.length) out.push(st[(i + off) % st.length]); if (fr.length && out.length < list.length) out.push(fr[(i + off) % fr.length]); if (out.length > 12) break; }
  return out.filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i);
}

function cardsBlock(type, c, data, kindKey) {
  const T = TYPES[type];
  const count = data ? data.count : 0;
  const lines = rot(data ? data.taglines || [] : [], OFF[kindKey || type] || 0);
  let cards = "";
  const shown = count > 0 ? Math.min(count, 5) : 3;
  const profs = data && Array.isArray(data.profiles) ? mixKinds(data.profiles, OFF[kindKey || type] || 0) : [];
  const shownN = profs.length && count > 0 ? Math.min(shown, profs.length) : shown;
  for (let i = 0; i < shownN; i += 1) cards += card(T.craft, c.name, lines[i], profs[i]);
  cards += moreTile(`verified ${esc(T.label)} in and around ${esc(c.name)}`);
  return `<section class="ct-sec ct-sec--white ct-sec--tight" id="handpicked" aria-labelledby="hp-h"><div class="ct-wrap">
<div class="ct-head"><span class="ct-hand">A few of the pros in ${esc(c.name)}</span><h2 id="hp-h">Meet your <span class="ct-squiggle">${esc(c.name)} photographers</span></h2>
<p>${count > 0 ? `Verified ${esc(T.label)} from ${esc(c.name)} are on ${camartesLink}.` : `Your request for ${esc(T.label)} in ${esc(c.name)} goes to verified, admin-approved professionals on ${camartesLink}, including teams that travel in from nearby cities.`} Names, faces and work stay private until one of them accepts <em>your</em> request, so your phone never rings with strangers.</p></div>
<div class="ct-cards">${cards}</div>
<div class="ct-reassure"><p><strong>You don&rsquo;t have to worry.</strong> Enter your budget and requirements only once, and we give you the best handpicked photographers in ${esc(c.name)} for them. No searching, no bargaining, no spam calls.</p><a class="ct-btn ct-btn--big" href="${LOGIN}">Get my handpicked photographers ${arrow}</a></div>
</div></section>`;
}

function faqItems(type, c, data, near) {
  const T = TYPES[type];
  const count = data ? data.count : 0;
  const nearText = near.length ? near.map((n) => n.name).join(", ") : "nearby towns";
  const extra = GUIDES[type] ? GUIDES[type].faq(c.name) : [];
  const unlisted = c.extra || c.stateLevel;
  const base = [
    [`How do I find the best ${T.one} in ${c.name}?`,
      `Skip the endless scrolling. Tell us the shoot, the date, the area and your budget once. We send it to verified ${c.name} ${T.label} who match, and up to six can accept. You compare and confirm the one you like.`],
    [`How many verified ${T.label} work in ${c.name}?`,
      unlisted ? `We are growing across ${c.state || "India"}. Right now your request can go to verified ${T.label} for your event city, a specific area, or a team that travels from a nearby city. Share your shoot and we check who is available for your date.` : count > 0 ? `Many verified ${T.label} from ${c.name} are registered on Camartes right now, and new ones join regularly.` : `Verified ${T.label} from ${c.name} are registered on Camartes and new ones join regularly. Share your requirement and we check who is free for your date.`],
    [`Why can't I see names and photos?`,
      `Every professional is KYC-verified on Camartes and their details stay private until they accept your request. It keeps your phone free of spam calls and keeps the focus on your shoot, not on price shopping.`],
    [`Does Book A Shoot charge a fee or commission?`,
      `No. Book A Shoot takes zero commission, no platform fee and no GST. After a professional accepts and you confirm, your full budget is paid directly to them, outside the app. We only help you search and match.`],
    [`What if nobody replies?`,
      `A studio that doesn't respond within an hour is replaced by another matching one, so your request doesn't sit unanswered.`],
    [`Can I book ${T.label} from ${nearText}?`,
      `Yes. In the request you can choose a studio from ${c.name}, from a particular locality, or a team that travels from another city.`],
  ];
  return extra.length ? [...extra, ...base.filter((_, i) => [1, 2, 3, 4].includes(i))] : base;
}

/* ---------- answer-first guides for the event pages ---------- */
const GUIDES = {
  haldi: {
    answer: (c) => `To book the best photographer for a haldi ceremony in ${c}, tell Book A Shoot your date, venue area and budget once. Verified ${c} photographers who match accept your request, up to six can reply, and you confirm the one you like. No platform fee, and you pay the photographer directly.`,
    near: (c) => `Looking for a haldi photographer near you in ${c}? We only match verified photographers from ${c} and the towns around it, so travel stays sensible. The top haldi photographers are the ones who stay quick and candid when everyone is laughing, throwing petals and covered in colour.`,
    coversH: "What a haldi photographer covers",
    covers: ["The ritual itself: the first haldi, who applies it and the reactions", "Candid family moments, teasing and laughter", "Details: bowls of haldi, marigold decor, outfits and jewellery", "Bride or groom portraits in the turmeric glow", "Group photos with relatives and friends", "Petals, colours and the playful chaos at the end"],
    chooseH: (c) => `How to choose the top haldi photographer in ${c}`,
    choose: ["Ask for candid haldi work, not only posed portraits. Portfolios unlock once a photographer accepts your request.", "Make sure they can handle bright daylight and splashes of colour, and protect their gear.", "Check whether they bring a second shooter. Crowded haldis need two pairs of eyes.", "Confirm what you receive and when: edited photos, any album, and the delivery timeline.", "Agree the amount in chat before you confirm. You pay the photographer directly."],
    faq: (c) => [
      [`Who is the best photographer for haldi ceremony in ${c}?`, `The best photographer is the one whose style and budget fit your haldi. Share your date, area and budget with Book A Shoot and verified ${c} photographers who match accept your request. Up to six can reply, and you compare them before you confirm one.`],
      [`How do I find a haldi photographer near me in ${c}?`, `Start a request with your haldi date and venue area. We match verified photographers from ${c} and nearby towns, so you do not scroll through directories or call studios one by one.`],
      [`What does a haldi photographer cover?`, `A haldi photographer covers the ritual, candid family moments, decor and outfit details, couple portraits and group photos. Mention in your request if you also want video coverage.`],
      [`Candid or traditional photos for a haldi ceremony?`, `Haldi is fast and playful, so candid coverage captures the real reactions. Posed family photos are easiest before the colours start. You can ask for both in the same request.`],
      [`How early should I book a haldi photographer in ${c}?`, `As soon as the date is fixed. Wedding events often cluster on the same days, and an early request reaches more available photographers.`],
    ],
  },
  maternity: {
    answer: (c) => `To book the best maternity photographer in ${c}, tell Book A Shoot your preferred date, the mood you want and your budget once. Verified ${c} photographers who match accept your request, up to six can reply, and you confirm the one you like. No platform fee, and you pay the photographer directly.`,
    near: (c) => `Searching for a maternity photographer near you in ${c}? We match verified photographers from ${c} and the towns around it. The top maternity photographers are patient, work at your pace, and know how to pose and light a baby bump so you feel comfortable throughout.`,
    coversH: "What a maternity shoot covers",
    covers: ["Solo portraits of the mother-to-be", "Couple portraits and baby bump close-ups", "Family and sibling photos", "Flowing gowns, florals and golden-hour light outdoors", "Relaxed shoots at home or in a studio", "Small details: hands, shoes, keepsakes"],
    chooseH: (c) => `How to choose the top maternity photographer in ${c}`,
    choose: ["Look for a calm, patient style. Portfolios unlock once a photographer accepts your request.", "Ask how they plan comfort breaks, seating and timing.", "Discuss outfits, location and light before the day.", "Mention any preference, such as a woman photographer, in your request.", "Confirm edited photo count, delivery time and any album, then agree the amount in chat."],
    faq: (c) => [
      [`Who is the best maternity photographer in ${c}?`, `The best fit is the photographer whose style and budget suit you. Share your date, mood and budget with Book A Shoot and verified ${c} photographers who match accept your request. You compare up to six before you confirm.`],
      [`How do I find a maternity photographer near me in ${c}?`, `Start a request with your preferred date and location. We match verified photographers from ${c} and nearby towns, so you do not need to call studios one by one.`],
      [`When is the best time for a maternity shoot?`, `Many families shoot in the later months of pregnancy, when the bump is clearly visible. Check with your doctor and pick a day when you feel rested and comfortable.`],
      [`Can I ask for a woman photographer?`, `Yes. Mention any preference in your request and the photographers who can meet it respond.`],
      [`Indoor or outdoor maternity shoot?`, `Both work. Outdoor shoots in soft morning or golden-hour light look warm and natural, while home or studio shoots are easier on hot days. You can describe your plan in the request.`],
    ],
  },
  baby: {
    answer: (c) => `To book the best baby shoot photographer in ${c}, tell Book A Shoot your baby's age, the mood you want and your budget once. Verified ${c} photographers who match accept your request, up to six can reply, and you confirm the one you like. No platform fee, and you pay the photographer directly.`,
    near: (c) => `Looking for a baby photographer near you in ${c}? We match verified photographers from ${c} and the towns around it. The top baby photographers are patient, quick and gentle, and they plan the shoot around naps and feeds rather than the other way round.`,
    coversH: "What a baby shoot covers",
    covers: ["Newborn portraits and tiny details", "Milestone shoots through the first year", "Baby portraits in festive outfits", "Family portraits with the baby", "Relaxed shoots at home or in a studio", "Parent and sibling moments"],
    chooseH: (c) => `How to choose the top baby photographer in ${c}`,
    choose: ["Look for a patient style with natural expressions. Portfolios unlock once a photographer accepts your request.", "Ask how they handle feeds, naps and fussy moments.", "Check they are comfortable with safe handling, props and a clean setup.", "Decide between a home visit and a studio, and say so in your request.", "Confirm edited photo count and delivery time, then agree the amount in chat."],
    faq: (c) => [
      [`Who is the best baby shoot photographer in ${c}?`, `The best fit is the photographer whose style and budget suit your family. Share your baby's age, mood and budget with Book A Shoot and verified ${c} photographers who match accept your request. You compare up to six before you confirm.`],
      [`How do I find a baby photographer near me in ${c}?`, `Start a request with your baby's age and the place you prefer. We match verified photographers from ${c} and nearby towns, so you do not need to call studios one by one.`],
      [`What is the best age for a newborn shoot?`, `Many families shoot newborns in the first couple of weeks, when babies sleep more. Ask your photographer and your paediatrician what suits your baby.`],
      [`Can the photographer come to my home?`, `Mention a home visit in your request and the photographers who can travel to you respond. A familiar place often keeps babies calmer.`],
      [`What should the baby wear for the shoot?`, `Soft, comfortable outfits in warm colours photograph beautifully. Your photographer can share ideas once they accept your request.`],
    ],
  },
};

function guideBlock(type, c) {
  const G = GUIDES[type];
  if (!G) return "";
  const li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join("");
  const T = TYPES[type];
  return `<section class="ct-sec" aria-labelledby="gd-h"><div class="ct-wrap ct-guide">
<div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(G.answer(c.name))}</p></div>
<h2 id="gd-h">Best ${esc(T.label)} near you in ${esc(c.name)}</h2><p>${esc(G.near(c.name))}</p>
<div class="ct-guide__cols"><div><h2>${esc(G.coversH)}</h2><ul class="ct-list">${li(G.covers)}</ul></div>
<div><h2>${esc(G.chooseH(c.name))}</h2><ol class="ct-list ct-list--num">${li(G.choose)}</ol></div></div>
<p class="ct-searches"><strong>People also search:</strong> ${T.searches(c.name).map(esc).join(" &middot; ")}</p>
</div></section>`;
}

const camartesLink = '<a href="https://camartes.com/" rel="noopener">Camartes</a>';
function noFeeBlock() {
  return `<section class="ct-nofee" aria-labelledby="nf-h"><div class="ct-wrap"><div class="ct-nofee__box">
<div><span class="ct-hand">Our biggest promise</span><h2 id="nf-h">Zero commission. Your full budget goes to your photographer.</h2>
<p>No platform fee and no GST from us. You pay your photographer directly. Verified pros from ${camartesLink}.</p></div>
<ul><li><span class="ct-ok">&#10003;</span>0% commission to Book A Shoot</li><li><span class="ct-ok">&#10003;</span>100% of your budget reaches the photographer</li><li><span class="ct-ok">&#10003;</span>You pay them directly, not in the app</li><li><span class="ct-ok">&#10003;</span>Your number goes only to photographers who accept</li></ul>
<a class="ct-btn" href="/why-choose-us">Why choose us</a></div></div></section>`;
}

/* ---------- the 20-phrase keyword guide (pan-India framework) ---------- */
const SERVICE_LINK = {
  wedding: "/wedding-photography", pre: "/pre-wedding-photography", candid: "/candid-photography", engagement: "/services/engagement",
  birthday: "/birthday-photography", maternity: "/maternity-photography", baby: "/newborn-photography", video: "/event-videography",
  cine: "/wedding-cinematography", services: "/services", book: "/how-to-book", works: "/how-it-works", choose: "/how-to-select-the-best-photographer",
};
function kwEntries(X, has, slug) {
  const a = (href, text) => `<a href="${href}">${text}</a>`;
  const wedding = has && has.wedding ? `/photographers/wedding/${slug}` : SERVICE_LINK.wedding;
  const pre = has && has.prewedding ? `/photographers/pre-wedding/${slug}` : SERVICE_LINK.pre;
  const mat = has && has.maternity ? `/photographers/maternity/${slug}` : SERVICE_LINK.maternity;
  const baby = has && has.baby ? `/photographers/baby/${slug}` : SERVICE_LINK.baby;
  const vid = has && has.video ? `/videographers/${slug}` : SERVICE_LINK.video;
  const body = [
    `Tell Book A Shoot your shoot, date and budget once and your request goes to the best verified photographers matched to ${esc(X)}. You choose where they come from: your event city, a specific area or another city. ${a("/best-photographers-near-me", "Best photographers near me")} &middot; ${a(SERVICE_LINK.works, "How it works")}.`,
    `Your full brief goes to up to six verified photographers matched on budget and location. They respond within one hour, so you never explain your shoot twice. ${a("/photographers-near-me", "Photographers near me, by city")}.`,
    `Affordable means a fit for your budget. Enter it once and see three tiers, Essential, Signature and Elite, calculated from your requirements. Book A Shoot takes zero commission, so your full budget reaches the photographer. ${a("/affordable-photographers-near-me", "Affordable photographers near me")}.`,
    `Set the budget you are comfortable with. If your requirements are a little tight for it, the app says so and lets you adjust them or see the closest options. There is no bargaining. ${a("/photographers-under-budget", "Photographer under budget")}.`,
    `The best photographer is the one whose style and budget fit your shoot. Photographers on Book A Shoot are KYC-verified by ${a("https://camartes.com/", "Camartes")}, so you compare portfolios and personalities. ${a(SERVICE_LINK.choose, "How to choose the best photographer")}.`,
    `We do not publish a ranked list. Instead you receive up to six verified photographers who have read your request and accepted. Compare their portfolios, social media and reviews, then confirm one. ${a("/top-10-photographers", "Why we send six, not a ranked list")}.`,
    `One request can cover every wedding event, from haldi to reception, matched to your budget tier and location choice. ${a("/wedding-photographers-near-me", "Wedding photographers near me")} &middot; ${a(wedding, "Wedding photography")}.`,
    `Say whether you want candid, traditional or both. The verified photographers who accept have already read your request. ${a(wedding, "Explore wedding photographers")}.`,
    `Start with an honest budget. Pick Essential, Signature or Elite for your wedding days and requirements, and your request reaches photographers according to that tier. Zero commission from us.`,
    `Choose candid coverage, traditional coverage or both in the photography step, and set the team size. ${a(SERVICE_LINK.candid, "Candid photography")}.`,
    `Share the mood, the location idea and your budget, and verified photographers respond with their portfolios. ${a(pre, "Pre-wedding shoots")}.`,
    `The ring ceremony, family and the celebration around it. ${a(SERVICE_LINK.engagement, "Engagement photography")}.`,
    `First birthdays, milestone birthdays and surprise parties. Add the hours and deliverables you need. ${a(SERVICE_LINK.birthday, "Birthday photography")}.`,
    `Bump portraits, couple shots and family photos, planned around your comfort. ${a(mat, "Maternity photography")}.`,
    `Newborn portraits and milestone shoots, at home or in a studio. ${a(baby, "Baby and newborn photography")}.`,
    `Posed family portraits, rituals and ceremonies. Choose traditional coverage on its own or alongside candid in the same request.`,
    `Add videography to the same request: traditional ceremony films, cinematic storytelling or both, and the number of videographers. ${a("/videographers-near-me", "Videographers near me")} &middot; ${a(vid, "Event videography")}.`,
    `Ceremony films and cinematic wedding stories from verified videographers. ${a(SERVICE_LINK.cine, "Wedding cinematography")}.`,
    `There is no fixed catalogue to decode. Build your requirements once and Book A Shoot calculates three tiers, Essential, Signature and Elite, so you can adjust the requirements until the budget feels right. ${a(SERVICE_LINK.services, "All services")}.`,
    `About eleven short steps, once, and verified photographers come to you. Nothing is charged to send, and you pay your photographer directly. ${a("/book-a-photographer-online", "Book a photographer online")} &middot; ${a(SERVICE_LINK.book, "How to book, step by step")}.`,
  ];
  return LOC.phrases.map((ph, i) => [ph.replace("{X}", X), body[i]]);
}

const KW_GROUPS = [
  { h: "Find a photographer near you", idx: [0, 1, 2, 3, 4, 5, 19], open: true },
  { h: "Wedding photography", idx: [6, 7, 8, 9, 10, 11, 15] },
  { h: "Family and celebration shoots", idx: [12, 13, 14] },
  { h: "Videography and packages", idx: [16, 17, 18] },
];

function kwBlock(c, has, stateInfo) {
  const X = c.name;
  const entries = kwEntries(X, has, c.slug);
  const st = c.state ? `<a href="/photographers/state/${stateSlugOf(c.state)}">${esc(c.state)}</a>` : "";
  const live = stateInfo && stateInfo.live.length ? stateInfo.live.filter((n) => n.slug !== c.slug).slice(0, 5) : [];
  const liveTxt = live.length ? ` Verified photographers from ${live.map((n) => `<a href="/photographers/${n.slug}">${esc(n.name)}</a>`).join(", ")} are already on Camartes and can travel to ${esc(X)}.` : "";
  const intro = c.stateLevel
    ? `Whether you want the best photographer in ${esc(X)} for a wedding, a pre-wedding shoot or a family celebration, the process is the same: one request, three budget tiers, and verified photographers who come to you. Choose the type of shoot below.`
    : `Looking for the best photographer in ${esc(X)}${st ? `, ${st}` : ""}? Send one request for a wedding, pre-wedding shoot, engagement, birthday, maternity or baby shoot, or for videography. A photographer near you in ${esc(X)} can be chosen by event city, area, or from another city.${liveTxt}`;
  const quick = [
    ["Wedding", SERVICE_LINK.wedding], ["Pre-wedding", SERVICE_LINK.pre], ["Candid", SERVICE_LINK.candid], ["Engagement", SERVICE_LINK.engagement],
    ["Birthday", SERVICE_LINK.birthday], ["Maternity", SERVICE_LINK.maternity], ["Baby and newborn", SERVICE_LINK.baby], ["Videography", SERVICE_LINK.video],
  ].map(([t, h]) => `<a class="ct-chip" href="${h}">${t}</a>`).join("");
  const panels = KW_GROUPS.map((g) => {
    const rows = g.idx.map((k) => `<div class="ct-acc__q"><h4>${esc(entries[k][0])}</h4><p>${entries[k][1]}</p></div>`).join("");
    return `<details class="ct-acc"${g.open ? " open" : ""}><summary><h3>${esc(g.h)}</h3></summary><div class="ct-acc__body">${rows}</div></details>`;
  }).join("");
  return `<section class="ct-sec" id="kw-guide" aria-labelledby="kw-h"><div class="ct-wrap ct-kwg"><div class="ct-head"><span class="ct-hand">Book by type of shoot</span>
<h2 id="kw-h">Photographers in ${esc(X)}: what you can book</h2><p>${intro}</p></div><div class="ct-chips ct-chips--tight">${quick}</div><div class="ct-accs">${panels}</div></div></section>
`;
}

function promise(c) {
  return `<section class="ct-promise" aria-label="Our promise"><div class="ct-wrap"><p>You don&rsquo;t have to struggle. <b>We handpick the best in ${esc(c.name)}</b> for your budget and preferences.</p></div></section>`;
}

function stepsBlock(c) {
  return `<section class="ct-sec ct-sec--peach" aria-labelledby="st-h"><div class="ct-wrap">
<div class="ct-head"><span class="ct-hand">Easy as 1, 2, 3</span><h2 id="st-h">Pick your shoot and budget. <span class="ct-squiggle">We do the rest.</span></h2><p>No chasing. No ten WhatsApp groups. No repeating your story to every studio in ${esc(c.name)}. <a href="/how-it-works">See how it works</a> or <a href="/how-to-book">how to book</a>.</p></div>
<div class="ct-steps">
<div class="ct-step"><h3>Tell us the shoot</h3><p>Event, date, area, deliverables. One quick request covers a single shoot or a whole multi-day wedding.</p></div>
<div class="ct-step"><h3>Choose your budget</h3><p>Essential, Signature, Elite, or your own amount. We only match pros who fit it.</p></div>
<div class="ct-step"><h3>Up to six verified pros say yes</h3><p>Compare who accepted, chat, and confirm one. The rest are released automatically. You pay them directly.</p></div>
</div></div></section>`;
}

function versusBlock(c) {
  return `<section class="ct-sec" aria-labelledby="vs-h"><div class="ct-wrap">
<div class="ct-head"><span class="ct-hand">Not another directory</span><h2 id="vs-h">Why people book ${esc(c.name)} shoots here</h2></div>
<div class="ct-vs"><div class="ct-vs__them"><h3>The usual way</h3><ul>
<li><span class="ct-x">&times;</span>Scroll through endless profiles</li><li><span class="ct-x">&times;</span>Call studios one by one</li><li><span class="ct-x">&times;</span>Wait on replies that never come</li><li><span class="ct-x">&times;</span>Your number sold to everyone</li></ul></div>
<div class="ct-vs__us"><h3>The Book A Shoot way</h3><ul>
<li><span class="ct-ok">&#10003;</span>Tell us once, we do the matching</li><li><span class="ct-ok">&#10003;</span>Up to six KYC-verified studios respond</li><li><span class="ct-ok">&#10003;</span>No reply in an hour? Another pro steps in</li><li><span class="ct-ok">&#10003;</span>Zero commission. Your full budget goes to the photographer</li></ul></div></div>
</div></section>`;
}

const searchBox = (target) => `<div class="ps" data-place-search${target ? ` data-filter-target="${target}"` : ""}></div><script src="/assets/js/place-search.js?v=1" defer></script>`;

function linksBlock(c, pages, near) {
  const chips = pages.map((p) => `<a class="ct-chip" href="${p.href}">${esc(p.text)}</a>`).join("");
  const nearChips = near.map((n) => `<a class="ct-chip" href="/photographers/${n.slug}">${esc(n.name)} <small>photographers</small></a>`).join("");
  return `<section class="ct-sec ct-sec--white" aria-labelledby="ln-h"><div class="ct-wrap">
<div class="ct-head"><span class="ct-hand">More in ${esc(c.name)}</span><h2 id="ln-h">Everything we shoot in ${esc(c.name)}</h2></div>
<div class="ct-chips">${chips}</div>
${near.length ? `<div class="ct-head" style="margin-top:44px"><h2 style="font-size:clamp(22px,3vw,30px)">Also live nearby</h2></div>${searchBox("#nearby-chips")}<div class="ct-chips" id="nearby-chips">${nearChips}</div>` : ""}
</div></section>`;
}

function faqBlock(items) {
  const rows = items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("");
  return `<section class="ct-sec ct-sec--peach" aria-labelledby="fq-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Good questions</span><h2 id="fq-h">Quick answers</h2></div><div class="ct-faq">${rows}</div></div></section>`;
}

function finalBlock(type, c) {
  const T = TYPES[type];
  return `<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>Book the best ${esc(T.label)} in ${esc(c.name)}, within your budget.</h2><p>Takes about two minutes. Share your requirements and budget, and verified ${esc(T.label)} come to you.</p><a class="ct-btn ct-btn--big" href="${LOGIN}">${esc(T.cta)} ${arrow}</a></div></section>`;
}

/* ---------- map ---------- */
function mapBlock(list, opts = {}) {
  const seed = JSON.stringify(list.map((c) => ({ name: c.name, lat: c.lat, lon: c.lon }))).replace(/</g, "\\u003c");
  const chips = list.map((c) => `<a class="ct-chip" href="/photographers/${c.slug}">${esc(c.name)}</a>`).join("");
  return `<section class="ct-sec ct-sec--peach ct" id="cities" aria-labelledby="map-h" style="font-family:'DM Sans',sans-serif"><div class="ct-wrap">
<div class="ct-head"><span class="ct-live"><i></i>Live now</span><h2 id="map-h">${opts.h2 || `All the cities our photographers are from`}</h2>
<p>${opts.p || `Verified photographers and videographers from <b data-map-count>${list.length}</b> towns across India are registered on Camartes, and the map grows every time someone new joins. Tap your city to meet the photographers.`} <a href="/photographers/locations">Browse every state, city and town</a>.</p></div>
<div class="map" data-india-map data-cities='${esc(seed)}'><div class="map__stage"><div style="position:relative"><svg class="map__svg" data-map-svg role="img" aria-label="Map of India with a pin on every town our professionals are from"></svg><div class="map__tip" data-map-tip hidden></div></div>
<div class="map__side"><span class="ct-hand">Find your people</span><h3>Pick a city, get its best</h3><p>Every pin is a real town where verified Camartes professionals live and work. Click one and see who is there for your shoot.</p>
<button class="ct-btn map__find" type="button" data-near-me>${pinSvg} Find photographers near me</button>
${searchBox(".map__chips")}<div class="ct-chips map__chips" aria-label="All cities">${chips}</div><script src="/assets/js/chips-more.js?v=1" defer></script></div></div></div>
</div></section>`;
}

/* ---------- shells ---------- */
const shellSource = () => read(path.join(SRC, "photographers", "hyderabad.html"));

function parseShell() {
  const s = shellSource();
  const mainAt = s.indexOf('<main id="main">');
  const endAt = s.lastIndexOf("</main>");
  if (mainAt < 0 || endAt < 0) throw new Error("generate-city-pages: the template page has no <main>");
  return { top: s.slice(0, mainAt), bottom: s.slice(endAt + "</main>".length) };
}

function setMeta(top, m) {
  let t = top;
  const rep = (re, val) => { t = re.test(t) ? t.replace(re, val) : t; };
  rep(/<title>.*?<\/title>/s, `<title>${esc(m.title)}</title>`);
  rep(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(m.desc)}">`);
  if (m.noindex) rep(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, follow">');
  rep(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${HOST}${m.path}">`);
  rep(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${HOST}${m.path}">`);
  rep(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(m.title)}">`);
  rep(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(m.desc)}">`);
  rep(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${HOST}/assets/img/${m.og}">`);
  rep(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${esc(m.title)}">`);
  rep(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(m.title)}">`);
  rep(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(m.desc)}">`);
  rep(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${HOST}/assets/img/${m.og}">`);
  t = t.replace(/<link rel="preload" as="image"[^>]*>\n?/g, "");
  t = t.replace(/<script type="application\/ld\+json">.*?<\/script>\n?/gs, "");
  t = t.replace(/(<link rel="stylesheet" href="\/assets\/css\/site\.css[^>]*>)/, `$1\n<link rel="stylesheet" href="/assets/css/cities.css?v=34">`);
  t = t.replace("</head>", `<script type="application/ld+json">${JSON.stringify(m.schema).replace(/</g, "\\u003c")}</script>\n</head>`);
  t = t.replace(/<body class="[^"]*">/, '<body class="is-inner">');
  return t;
}

const picture = (img, alt, eager) => {
  const sizes = [360, 720, 1440].filter((w) => exists(`assets/img/opt/${img}-${w}w.webp`));
  const src = exists(`assets/img/opt/${img}-960w.webp`) ? `${img}-960w` : `${img}-${sizes[sizes.length - 1] || 720}w`;
  return `<img class="ct-hero__img" style="object-position:center 25%" src="/assets/img/opt/${src}.webp" srcset="${sizes.map((w) => `/assets/img/opt/${img}-${w}w.webp ${w}w`).join(", ")}" sizes="100vw" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};

// CamReels city pages rotate through three photos kept apart from every other CamReels page
const SPARE_HEROES = ["camreels/h-spare-1", "camreels/h-spare-2", "camreels/h-spare-3"];
const spareFor = (slug) => SPARE_HEROES[[...slug].reduce((n, ch) => n + ch.charCodeAt(0), 0) % SPARE_HEROES.length];
const SPARE_ALT = { "camreels/h-spare-1": "A content creator at a bright workspace with a camera and laptop", "camreels/h-spare-2": "A smiling woman in a bright studio with a camera behind her", "camreels/h-spare-3": "A happy family of four posing together at home" };

// Wedding and pre-wedding pages generated here use the matching shoot photos only (scripts/data/hero-images.json).
// Each generated page takes the next unused photo; a photo repeats only after every one has been used.
const HERO_SETS = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "hero-images.json"), "utf8"));
const heroTaken = { wedding: new Map(), prewedding: new Map(), haldi: new Map(), maternity: new Map(), baby: new Map() };
function shootHero(type, slug) {
  const RESERVED = ["w11", "w12", "w13"]; // used by /how-to-book, /how-it-works and the choosing guide
  const set = HERO_SETS[type] ? HERO_SETS[type].filter((i) => !RESERVED.includes(i.k)) : null;
  if (!set) return null;
  const taken = heroTaken[type];
  if (!taken.has(slug)) taken.set(slug, taken.size);
  const it = set[taken.get(slug) % set.length];
  return { img: `weddings/${it.k}`, og: `weddings/${it.k}.jpg`, alt: it.alt };
}

function heroBlock(type, c, data, near) {
  const T = TYPES[type];
  const spare = type === "reels" ? spareFor(c.slug) : null;
  const shoot = shootHero(type, c.slug);
  const main = isMain(c.slug);
  const kindImg = main && !shoot && (type === "video" || (type === "hub" && !exists(`assets/img/opt/cities/${c.slug}-1-960w.webp`))) ? kindHero(type, c.slug) : null;
  const cityImg = shoot ? shoot.img : kindImg ? kindImg : spare ? spare : exists(`assets/img/opt/cities/${c.slug}-1-960w.webp`) && (type === "hub" || type === "wedding") ? `cities/${c.slug}-1` : T.img;
  const count = data ? data.count : 0;
  const stickers = [
    count > 0 ? `Verified in ${c.name}` : "Matched to your budget",
    "KYC-verified pros",
    "0% commission",
  ].map((s) => `<span class="ct-sticker">${esc(s)}</span>`).join("") + `<a class="ct-sticker" href="https://camartes.com/" rel="noopener">Powered by Camartes</a>`;
  return `<section class="ct-hero">${picture(cityImg, shoot ? shoot.alt : spare ? SPARE_ALT[spare] : T.title(c.name), true)}<div class="ct-wrap">
<span class="ct-live"><i></i>${c.extra || c.stateLevel || count === 0 ? "Book online in" : "Live in"} ${esc(c.name)}</span><br><span class="ct-hand">${esc(T.hand(c.name))}</span>
<h1>${T.h1(c.name)}</h1><p class="ct-hero__lede">${esc(c.extra ? `Weddings, pre-wedding shoots, birthdays, baby shoots, corporate events and more in ${c.name}. You pick the shoot and the budget, and your request reaches the best verified photographers for your location choice.` : T.pitch(c.name))}</p>
<div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">${esc(T.cta)} ${arrow}</a>${c.extra || c.stateLevel ? '<a class="ct-btn ct-btn--ghost" href="#kw-guide">See every way to book</a>' : '<a class="ct-btn ct-btn--ghost" href="#handpicked">Peek at the photographers</a>'}</div>
<div class="ct-stickers">${stickers}</div></div></section>`;
}

function crumbs(items) {
  return `<nav class="ct-crumbs ct-wrap" aria-label="Breadcrumb">${items.map((i, n) => (n < items.length - 1 ? `<a href="${i[1]}">${esc(i[0])}</a> / ` : `<span>${esc(i[0])}</span>`)).join("")}</nav>`;
}

/* ---------- pipeline ---------- */
function relatedLinks(c, has) {
  const L = [];
  if (has.hub && !c.stateLevel) L.push({ href: `/photographers/${c.slug}`, text: `Best photographers in ${c.name}` });
  if (c.state || c.stateLevel) {
    if (c.state) L.push({ href: `/photographers/state/${stateSlugOf(c.state)}`, text: `Photographers in ${c.state}` });
    for (const [h, t] of [["/wedding-photography", "Wedding photography"], ["/pre-wedding-photography", "Pre-wedding shoots"], ["/candid-photography", "Candid photography"], ["/maternity-photography", "Maternity photography"], ["/newborn-photography", "Baby and newborn photography"], ["/birthday-photography", "Birthday photography"], ["/event-videography", "Event videography"], ["/wedding-cinematography", "Wedding videographers"]]) L.push({ href: h, text: `${t} in ${c.name}` });
  }
  if (has.wedding) L.push({ href: `/photographers/wedding/${c.slug}`, text: `Wedding photographers in ${c.name}` });
  if (has.prewedding) L.push({ href: `/photographers/pre-wedding/${c.slug}`, text: `Pre wedding shoot in ${c.name}` });
  if (has.haldi) L.push({ href: `/photographers/haldi/${c.slug}`, text: `Haldi photographers in ${c.name}` });
  if (has.maternity) L.push({ href: `/photographers/maternity/${c.slug}`, text: `Maternity shoot in ${c.name}` });
  if (has.baby) L.push({ href: `/photographers/baby/${c.slug}`, text: `Baby shoot in ${c.name}` });
  if (has.video) L.push({ href: `/videographers/${c.slug}`, text: `Videographers in ${c.name}` });
  if (has.reels) L.push({ href: `/camreels/${c.slug}`, text: `CamReels in ${c.name}` });
  for (const [dir, text] of [["birthday", "Birthday photographers"], ["corporate", "Corporate event photographers"], ["product", "Product photographers"], ["pooja", "Pooja photographers"], ["housewarming", "Housewarming photographers"]]) {
    if (exists(`photographers/${dir}/${c.slug}.html`)) L.push({ href: `/photographers/${dir}/${c.slug}`, text: `${text} in ${c.name}` });
  }
  return L;
}

function pageSchema(type, c, path_, title, desc, faq, count) {
  const T = TYPES[type];
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, about: { "@id": `${HOST}${path_}#service` } },
      {
        "@type": "Service", "@id": `${HOST}${path_}#service`, name: `${T.label[0].toUpperCase()}${T.label.slice(1)} in ${c.name}`, serviceType: `${T.one[0].toUpperCase()}${T.one.slice(1)} booking`,
        provider: { "@id": "https://bookashoot.online/#organization" }, areaServed: c.stateLevel ? { "@type": "State", name: c.name } : c.state ? { "@type": "City", name: c.name, containedInPlace: { "@type": "State", name: c.state } } : { "@type": "City", name: c.name },
        description: `Book a verified ${T.one} in ${c.name} through one request. ${count > 0 ? `Many verified ${T.label} from ${c.name} are registered on Camartes.` : ""}`.trim(),
      },
      { "@type": "BreadcrumbList", itemListElement: (type === "state" ? [["Home", "/"], ["Photographers", "/photographers"], ["All locations", "/photographers/locations"], [c.name, path_]] : type === "hub" && c.state ? [["Home", "/"], ["Photographers", "/photographers"], [c.state, `/photographers/state/${stateSlugOf(c.state)}`], [c.name, path_]] : type === "hub" ? [["Home", "/"], ["Photographers", "/photographers"], [c.name, path_]] : [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${c.slug}`], [T.label[0].toUpperCase() + T.label.slice(1), path_]]).map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
}

// Meta descriptions stay within 160 characters: long town names drop trailing sentences.
function fitDesc(d) {
  let parts = d.split(/(?<=\.)\s+/);
  while (parts.join(" ").length > 160 && parts.length > 1) parts.pop();
  return parts.join(" ");
}

function placesBlock(type, c) {
  if (type !== "state") return "";
  const chips = (c.children || []).map((n) => `<a class="ct-chip" href="/photographers/${n.slug}">${esc(n.name)}${n.live ? " <small>verified pros live</small>" : ""}</a>`).join("");
  return `<section class="ct-sec ct-sec--white" aria-labelledby="pl-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Cities and towns</span><h2 id="pl-h">Find photographers in cities and towns across ${esc(c.name)}</h2><p>Pick your place to see photographers, videographers and the shoots you can book there.</p></div>${searchBox("#state-chips")}<div class="ct-chips" id="state-chips">${chips}</div></div></section>`;
}


/* ---------- local editorial for the 15 focus cities ---------- */
function editorialBlock(c) {
  const e = ED[c.slug];
  if (!e) return "";
  const li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join("");
  return `<section class="ct-sec" id="local-guide" aria-labelledby="lg-h"><div class="ct-wrap ct-guide">
<div class="ct-answer"><span class="ct-hand">Local planning guide</span><p>${esc(e.lede)}</p></div>
<h2 id="lg-h">Photography in ${esc(c.name)}: a local story</h2><p>${esc(e.story)}</p>
<div class="ct-guide__cols"><div><h2>What to include in your ${esc(c.name)} brief</h2><p>${esc(e.brief)}</p></div>
<div><h2>Planning details worth sharing</h2><ul class="ct-list">${li(e.tips)}</ul></div></div>
<h2>Photography and creative services in ${esc(c.name)}</h2><p>${esc(e.services)}</p>
<p><strong>Areas customers often mention:</strong> ${esc(e.areas)}. These are planning references. Matching depends on your request and the photographers' coverage, so always enter your exact venue.</p>
<p class="ct-searches"><strong>Your privacy:</strong> your phone number reaches only the photographers who accept your request, so you get no stream of unwanted calls. <a href="/why-choose-us">Why choose Book A Shoot</a> &middot; <a href="/how-it-works">How it works</a></p>
</div></section>`;
}

function swapMeta(html, e) {
  const t = esc(e.title), d = esc(e.desc);
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${d}$2`);
}

function citiesSection(list) {
  const live = list.filter((c) => (c.photo && c.photo.count > 0) || (c.video && c.video.count > 0)).sort((a, b) => a.name.localeCompare(b.name));
  if (!live.length) return "";
  const chips = live.map((c) => `<a class="ct-chip" href="/photographers/${c.slug}">${esc(c.name)}</a>`).join("");
  return `<div class="ct"><section class="ct-sec ct-sec--white" id="our-cities" aria-labelledby="oc-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Across India</span><h2 id="oc-h">All the cities our photographers are from</h2><p>Verified photographers from ${live.length} cities and towns are registered on <a href="https://camartes.com/" rel="noopener">Camartes</a>, and the list keeps growing. You can hire from your own city, a specific area, or a team that travels from another city. <a href="/why-choose-us">Why choose Book A Shoot</a></p></div><div class="ct-chips">${chips}</div><p class="ct-note"><span><a href="/photographers/locations">Browse every state and city</a> &middot; <a href="/photographers-near-me">Photographers near me</a></span></p></div></section></div>`;
}

function renderPage(shell, type, c, data, near, has) {
  const T = TYPES[type];
  const base = T.title(c.name);
  let title = `${base} | Book A Shoot`;
  if (title.length > 60) title = base.length <= 60 ? base : `${T.one[0].toUpperCase()}${T.one.slice(1)}s in ${c.name}`;
  if (c.state && type === "hub" && !c.stateLevel) {
    const withState = `${base}, ${c.state}`;
    if (`${withState} | Book A Shoot`.length <= 60) title = `${withState} | Book A Shoot`;
    else if (withState.length <= 60) title = withState;
  }
  const p = `/${T.dir}/${c.slug}`;
  let desc = fitDesc(c.state && type === "hub" ? `Book a verified photographer in ${c.name}, ${c.state}. Weddings, pre-wedding, maternity, baby shoots and videography. One request, zero commission.` : T.desc(c.name));
  const ed = type === "hub" ? ED[c.slug] : null;
  if (ed) { title = ed.title; desc = fitDesc(ed.desc); }
  const faq0 = ed ? [...ed.faqs, ...faqItems(type, c, data, near).filter((_, i) => [3, 4].includes(i))] : faqItems(type, c, data, near);
  const faq = isMain(c.slug) && ["hub", "wedding", "video", "reels"].includes(type) ? [...cityFaqs(type, c), ...faq0.slice(0, ed ? 6 : 3)] : faq0;
  const meta = { noindex: ((Boolean(c.extra) && !c.mainIndex && !ed) || thin(type, c, data)) && !process.env.INDEX_ALL_LOCATIONS, title, desc, path: p, og: type === "reels" ? `${spareFor(c.slug)}.jpg` : shootHero(type, c.slug) ? shootHero(type, c.slug).og : T.og, schema: pageSchema(type, c, p, title, desc, faq, data ? data.count : 0) };
  const links = relatedLinks(c, has);
  const parents = type === "state" ? [["Home", "/"], ["Photographers", "/photographers"], ["All locations", "/photographers/locations"], [c.name]] : type === "hub" && c.state ? [["Home", "/"], ["Photographers", "/photographers"], [c.state, `/photographers/state/${stateSlugOf(c.state)}`], [c.name]] : type === "hub" ? [["Home", "/"], ["Photographers", "/photographers"], [c.name]] : [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${c.slug}`], [T.label[0].toUpperCase() + T.label.slice(1)]];
  const main = `<main id="main" class="ct">${heroBlock(type, c, data, near)}${(c.extra && !c.mainIndex) || c.stateLevel ? "" : cardsBlock(type, c, data)}${STEPS_STRIP}${crumbs(parents)}${promise(c)}${type === "hub" ? editorialBlock(c) + founderLinksBlock(c.name) + rankLinksBlock(c) : ""}${guideBlock(type, c)}${["hub", "wedding", "video", "reels"].includes(type) ? cityPack(type, c) : ""}${type === "state" ? placesBlock(type, c) + rankLinksBlock(c) : ""}${type === "state" || (type === "hub" && c.state) ? kwBlock(c, has, c.stateInfo) : ""}${type === "hub" || type === "state" ? "" : versusBlock(c)}${noFeeBlock()}${linksBlock(c, links, near)}${faqBlock(faq)}${finalBlock(type, c)}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">${esc(T.cta)} ${arrow}</a></div></main>`;
  return setMeta(shell.top, meta) + main + shell.bottom;
}

function injectAfterHero(html, block) {
  if (html.includes('id="handpicked"')) return html;
  // the six-step section follows the profiles, wherever the page had it before
  const stripRe = /<div class="ct"><section class="ct-sec ct-sec--peach" id="how-booking-works"[\s\S]*?<\/section><\/div>/;
  if (stripRe.test(html)) { html = html.replace(stripRe, ""); block += STEPS_STRIP.replace(/^<div class="ct">|<\/div>$/g, ""); }
  const h = html.indexOf('<section class="phero');
  const e = h > 0 ? html.indexOf("</section>", h) : -1;
  if (e < 0) return injectInto(html, block);
  const css = html.includes("cities.css") ? "" : '<link rel="stylesheet" href="/assets/css/cities.css?v=34">';
  let out = html.slice(0, e + 10) + `<div class="ct">${block}</div>` + html.slice(e + 10);
  return css ? out.replace("</head>", `${css}\n</head>`) : out;
}

function injectInto(html, block, marker = "handpicked") {
  if (html.includes(`id="${marker}"`)) return html;
  const cta = html.search(/<section class="cta[ "]/);
  const end = html.lastIndexOf("</main>");
  const at = cta > 0 ? cta : end;
  if (at < 0) return html;
  const css = html.includes("cities.css") ? "" : '<link rel="stylesheet" href="/assets/css/cities.css?v=34">';
  const withCss = css ? html.replace("</head>", `${css}\n</head>`) : html;
  const shift = withCss.length - html.length;
  return withCss.slice(0, at + shift) + `<div class="ct">${block}</div>` + withCss.slice(at + shift);
}

function writeLocationsIndex(shell, LOC, stateChildren, liveTowns) {
  const title = "Photographers in India by State and City | Book A Shoot";
  const desc = "Find a photographer near you in every Indian state, union territory and city. Weddings, pre-wedding, maternity, baby and videographers. Zero commission.";
  const faq = [
    ["How do I find a photographer near me in my state?", "Open your state or city page, then send one request with your shoot and budget. Verified photographers matched to your budget and location respond within an hour."],
    ["Which states and cities can I book in?", `Book A Shoot has pages for all ${LOC.states.length} states and union territories and ${LOC.locations.length} cities and towns, and verified photographers from ${liveTowns} towns are already live on Camartes.`],
    ["Can I hire a photographer from another city?", "Yes. In the location step you can choose your event city, a specific area, or a different city whose team travels to you."],
    ["Does Book A Shoot charge a commission?", "No. Zero commission, no platform fee and no GST from Book A Shoot. Your full budget is paid directly to your photographer."],
  ];
  const meta = {
    title, desc, path: "/photographers/locations", og: "heroes/photographers.jpg",
    schema: { "@context": "https://schema.org", "@graph": [
      { "@type": "CollectionPage", "@id": `${HOST}/photographers/locations#webpage`, url: `${HOST}/photographers/locations`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" } },
      { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Photographers", "/photographers"], ["All locations", "/photographers/locations"]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ] },
  };
  const cityChips = LOC.cities.map((x) => `<a class="ct-chip" href="/photographers/${x.slug}">Photographers in ${esc(x.name)}</a>`).join("");
  const stateBlocks = LOC.states.map((st) => {
    const kids = stateChildren.get(st.name);
    return `<details class="ct-acc"><summary><h3>Photographers in ${esc(st.name)}</h3></summary><div class="ct-acc__body"><p class="ct-acc__link"><a href="/photographers/state/${st.slug}">Open the ${esc(st.name)} page</a> or pick a place:</p><div class="ct-chips ct-chips--tight">${kids.map((k) => `<a class="ct-chip" href="/photographers/${k.slug}">${esc(k.name)}</a>`).join("")}</div></div></details>`;
  }).join("");
  const hero = `<section class="ct-hero">${picture("heroes/photographers", "Photographers in every Indian state and city", true)}<div class="ct-wrap"><span class="ct-live"><i></i>Pan-India</span><br><span class="ct-hand">Your city is on the list</span>
<h1>Find photographers in <em>every state and city</em></h1><p class="ct-hero__lede">${LOC.states.length} states and union territories, ${LOC.locations.length} cities and towns. Pick your place, tell us your shoot and budget once, and verified photographers come to you.</p>
<div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#states">Browse by state</a></div></div></section>`;
  const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], ["Photographers", "/photographers"], ["All locations"]])}${promise({ name: "your city" })}
<section class="ct-sec ct-sec--white" aria-labelledby="pc-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Priority cities</span><h2 id="pc-h">Best photographers in our priority cities</h2></div><div class="ct-chips">${cityChips}</div></div></section>
<section class="ct-sec" id="states" aria-labelledby="st-all"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">State by state</span><h2 id="st-all">Photographers near me, by state and union territory</h2></div>${searchBox()}<div class="ct-accs">${stateBlocks}</div></div></section>
${noFeeBlock()}${faqBlock(faq)}${finalBlock("hub", { name: "your city" })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
  write("photographers/locations.html", setMeta(shell.top, meta) + main + shell.bottom);
  return 1;
}


/* ---------- search-intent pages: one real page per way people search ---------- */
const INTENTS = [
  { slug: "best-photographers-near-me", map: true, title: "Best Photographers Near Me: How to Pick | Book A Shoot", desc: "Find the best photographers near you. Share your shoot once and up to six verified photographers matched to your budget and city can accept.", hand: "Best means the right fit", h1: "Best photographers <em>near me</em>, handpicked for you", lede: "The best photographer is the one whose style, availability and budget fit your shoot. Tell us once and we match you with up to six verified photographers.",
    answer: "To find the best photographers near you on Book A Shoot, share your event, date, location and budget once. Verified photographers matched to your budget and location read the request and accept if they are interested. Up to six can accept, and you compare their portfolios and confirm one.",
    secs: [["What “best” really means", ["Best is personal. A photographer who is perfect for a candid wedding may not be right for a corporate launch. So we match on the things that decide a good booking: the type of shoot, your date, your location choice and your budget.", "Every photographer is KYC-verified on Camartes, so you start with real professionals instead of unknown profiles."]], ["How we find your best six", ["You add your requirements once. We send the request to the best matches for your budget and location. Photographers who are comfortable with it accept, and anyone who declines or does not reply within an hour is replaced by the next best match.", "You choose where they come from: your event city, a specific area, or another city whose team travels to you."]], ["What to check before you confirm", ["Once photographers accept, their name, portfolio and social links unlock. Look at full galleries, not only highlight reels, then chat in the app and confirm the one you like. Our guide shows exactly what to look at."]]],
    faq: [["How do I find the best photographer near me?", "Share your shoot, date, location and budget once. Up to six verified photographers can accept, and you compare their portfolios before confirming."], ["Does Book A Shoot rank photographers?", "No. We do not sell rankings. You see the verified photographers who read your request and accepted it."], ["Is it free?", "Yes. No commission, no platform fee and no GST from Book A Shoot. You pay your photographer directly."]],
    links: [["How to choose the best photographer", "/how-to-select-the-best-photographer"], ["How it works", "/how-it-works"], ["Wedding photographers near me", "/wedding-photographers-near-me"]] },
  { slug: "affordable-photographers-near-me", map: true, title: "Affordable Photographers Near Me | Zero Commission", desc: "Find affordable photographers near you. See three budget tiers from your requirements or set your own. Zero commission, so your full budget reaches them.", hand: "Affordable, honestly", h1: "Affordable photographers <em>near me</em>, with zero commission", lede: "Affordable should mean a good fit for your budget, not a cheap compromise. You set the budget, and we only match photographers who are comfortable with it.",
    answer: "To find affordable photographers near you, add your requirements on Book A Shoot and choose one of three tiers, Essential, Signature or Elite, or enter your own budget. Because Book A Shoot charges zero commission, your full budget goes to the photographer you pick.",
    secs: [["Affordable without the awkward haggling", ["Photographers see your requirements and budget before they accept, and they only accept if it works for them. So there is no bargaining after the fact and no surprise add-ons from us."]], ["Where your money actually goes", ["Many platforms take a cut or add fees. We take nothing: no commission, no platform fee, no GST from Book A Shoot. You pay your photographer directly, outside the app, so every rupee of your budget reaches them."]], ["Ways to bring a budget down", ["Reduce coverage hours, choose fewer deliverables or skip the add-ons. The booking flow shows three tiers built from your requirements, and warns you if the budget is a little tight, so you can adjust before you send anything."]]],
    faq: [["How do I find an affordable photographer near me?", "Enter your requirements, then pick Essential, Signature or Elite, or set your own budget. Only photographers comfortable with it accept."], ["Does Book A Shoot add fees?", "No. There is no commission, platform fee or GST from us. You pay your photographer directly."], ["Can I change my requirements to lower the budget?", "Yes. The tiers are calculated from your requirements, so removing an add-on or reducing coverage changes them."]],
    links: [["Photographers under budget", "/photographers-under-budget"], ["Why choose us", "/why-choose-us"], ["How it works", "/how-it-works"]] },
  { slug: "photographers-under-budget", map: false, title: "Photographer Under Budget | Book A Shoot", desc: "Hire a photographer under your budget. Pick one of three tiers from your requirements or enter your own, and only comfortable photographers accept.", hand: "Your budget, respected", h1: "Hire a photographer <em>under your budget</em>", lede: "Start with the number you are comfortable with. We match photographers who can work with it, so you never have to negotiate.",
    answer: "To hire a photographer under budget, add your requirements on Book A Shoot, then choose Essential, Signature or Elite, or enter your own budget. If the budget is tight for what you asked for, the app tells you and lets you adjust requirements or see the closest options.",
    secs: [["Set the budget first", ["You can choose from three transparent tiers calculated from your requirements, or type in your own amount. Either way your budget is part of the request that photographers read before accepting."]], ["What if my budget is tight?", ["The app shows a gentle warning and offers two choices: adjust your requirements, such as fewer coverage hours or deliverables, or see the closest options. You are never pushed to spend more."]], ["Why nobody bargains", ["Because photographers see your budget upfront and accept only if they are comfortable, the deal starts on honest terms. And with zero commission from us, nothing is added on top."]]],
    faq: [["Can I enter my own budget?", "Yes. You can pick a tier or enter a custom budget."], ["What happens if my budget is too low for my requirements?", "The app flags it as a bit tight and lets you adjust requirements or see the closest options."], ["Do photographers negotiate after accepting?", "They accept knowing your requirements and budget, so there is nothing to haggle over. You agree the final details in chat."]],
    links: [["Affordable photographers near me", "/affordable-photographers-near-me"], ["How to book", "/how-to-book"], ["Why choose us", "/why-choose-us"]] },
  { slug: "wedding-photographers-near-me", map: true, title: "Wedding Photographers Near Me: Verified | Book A Shoot", desc: "Find wedding photographers near you. One request covers every wedding event, matched to your budget and location. Verified, zero commission.", hand: "Every wedding event, one request", h1: "Wedding photographers <em>near me</em>, verified and matched", lede: "From haldi to reception, add every event to one request and let verified wedding photographers come to you.",
    answer: "To find wedding photographers near you, add every wedding event, your preferred style (candid, traditional or both) and your budget in one Book A Shoot request. Verified photographers matched to your city and budget accept, up to six can reply, and you confirm the one you like.",
    secs: [["One request for the whole wedding", ["Add each event, such as haldi, mehendi, sangeet, wedding and reception, with its date, time and location. Photographers read the full schedule before they accept, so nobody quotes for only one day."]], ["Candid, traditional or both", ["Say what you want, how many photographers you need and whether you also want videography. You can read more about each style on our wedding and candid photography pages."]], ["Local photographers or a travelling team", ["Choose a photographer from your wedding city, a specific area, or a team that travels from another city. That is useful for destination weddings or when your first choice city has fewer options."]]],
    faq: [["How do I find a wedding photographer near me?", "Add your wedding events, style and budget in one request. Verified photographers matched to your location accept, and you choose one."], ["Can I book photography and videography together?", "Yes. Add both in the same request and choose traditional, cinematic or both for video."], ["When should I book?", "As early as your dates are fixed. Popular dates fill up, and an earlier request gives photographers more time to respond."]],
    links: [["Wedding photography", "/wedding-photography"], ["Candid photography", "/candid-photography"], ["Pre-wedding photography", "/pre-wedding-photography"]], cityKind: "wedding" },
  { slug: "top-10-photographers", map: false, title: "Top Photographers Near Me: Why We Send You Six", desc: "Looking for the top 10 photographers? We do not sell rankings. You get up to six verified photographers who read your request and accepted it.", hand: "Honest about rankings", h1: "Top photographers near you: <em>why we send you six, not ten</em>", lede: "Top 10 lists are easy to publish and hard to trust. We show you the verified photographers who actually accepted your request.",
    answer: "Book A Shoot does not publish a ranked top 10 list. Instead, your request goes to the best verified photographers matched to your budget and location, and up to six who are interested accept. You compare their portfolios, social media and reviews, then confirm one.",
    secs: [["Why we skip the ranked list", ["Rankings often reflect who paid for placement, not who fits your shoot. A photographer ranked first for weddings may be the wrong choice for a baby shoot or a corporate event."]], ["What you get instead", ["Up to six verified photographers who have read your full request and said yes. They already know your date, location and budget, so you are comparing real options, not guessing."]], ["How to pick from your six", ["Review complete galleries, check their social media and reviews, chat in the app and confirm the one you like. Our guide explains what to look for and the red flags to avoid."]]],
    faq: [["Who are the top 10 photographers on Book A Shoot?", "We do not rank photographers. You get up to six verified photographers who accept your request."], ["Are the photographers verified?", "Yes. Every photographer is KYC-verified on Camartes."], ["Can I see profiles before sending a request?", "Profiles stay private until a photographer accepts. This protects your privacy and theirs."]],
    links: [["How to choose the best photographer", "/how-to-select-the-best-photographer"], ["Best photographers near me", "/best-photographers-near-me"], ["How it works", "/how-it-works"]] },
  { slug: "videographers-near-me", map: true, title: "Videographers Near Me: Wedding & Event Films | Book A Shoot", desc: "Find videographers near you for weddings, events and reels. Traditional, cinematic or both. Verified, matched to your budget, zero commission.", hand: "Films worth rewatching", h1: "Videographers <em>near me</em> for weddings, events and reels", lede: "Add videography to your request, or book it on its own. Choose traditional, cinematic or both, and let verified videographers come to you.",
    answer: "To find a videographer near you, add videography to your Book A Shoot request and choose traditional, cinematic or both, plus the number of videographers. Verified videographers matched to your budget and location accept, and you confirm one. There is no commission from Book A Shoot.",
    secs: [["Traditional or cinematic", ["Traditional video documents the full event in order. Cinematic films tell the story in a shorter, more styled edit. Many families choose both, and the booking flow lets you say so."]], ["Add-ons for bigger events", ["You can also request drone coverage, LED walls and web live streaming in the same request, so one brief covers everything."]], ["Short videos and reels", ["For short-form content, see CamReels, our reel service shot on DSLR with a gimbal for smooth, social-ready videos."]]],
    faq: [["How do I find a videographer near me?", "Add videography to your request, pick the style and team size, and verified videographers matched to your location can accept."], ["Can I book a videographer without a photographer?", "Yes. You choose which services to include in your request."], ["Is there a booking fee?", "No. Book A Shoot charges zero commission. You pay the videographer directly."]],
    links: [["Event videography", "/event-videography"], ["Wedding cinematography", "/wedding-cinematography"], ["CamReels", "/camreels"]], cityKind: "video" },
  { slug: "book-a-photographer-online", map: false, title: "Book a Photographer Online in India | Book A Shoot", desc: "Book a photographer online in minutes. Share your shoot once, pick a budget and confirm one of up to six verified photographers. Zero commission.", hand: "Book from your phone", h1: "Book a photographer <em>online</em> in India", lede: "No phone tag, no endless searching. Build your request once, pick a budget and choose from the photographers who accept.",
    answer: "To book a photographer online on Book A Shoot, log in, add your event and requirements, choose a budget tier or enter your own, choose where your photographers come from, and send the request. Verified photographers accept, up to six can reply, and you confirm one. Nothing is charged to send.",
    secs: [["What you do", ["Add event days, photography and videography needs, add-ons and deliverables. Review the summary, pick your budget and choose where photographers come from: your event city, a specific area or another city."]], ["What happens next", ["Your request goes to the best matches. They respond within an hour during our 9 AM to 9 PM window, and anyone who declines or stays silent is replaced. When photographers accept, their details unlock and you chat in the app."]], ["Paying your photographer", ["You confirm one photographer in the app and then pay them directly, outside the app. Book A Shoot does not take commission or add a platform fee."]]],
    faq: [["Can I really book a photographer online in India?", "Yes. Build your request on Book A Shoot and choose from the verified photographers who accept."], ["Do I pay anything to send a request?", "No. Nothing is charged to send."], ["How long does it take?", "Building a request takes a few minutes, and photographers respond within an hour in our 9 AM to 9 PM window."]],
    links: [["How to book, step by step", "/how-to-book"], ["How it works", "/how-it-works"], ["Why choose us", "/why-choose-us"]] },
];

function writeIntentPages(shell, list) {
  let n = 0;
  const live = (kind) => list.filter((c) => (kind === "video" ? c.video && c.video.count > 0 : c.photo && c.photo.count > 0));
  for (const P of INTENTS) {
    const path_ = `/${P.slug}`;
    const meta = {
      title: P.title, desc: P.desc, path: path_, og: "heroes/photographers.jpg",
      schema: { "@context": "https://schema.org", "@graph": [
        { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: P.title, description: P.desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, publisher: { "@id": "https://bookashoot.online/#organization" } },
        { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], [P.h1.replace(/<[^>]+>/g, "").slice(0, 60), path_]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
        { "@type": "FAQPage", mainEntity: P.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      ] },
    };
    const hero = `<section class="ct-hero">${picture("heroes/photographers", P.title.split(" | ")[0], true)}<div class="ct-wrap"><span class="ct-hand">${esc(P.hand)}</span>
<h1>${P.h1}</h1><p class="ct-hero__lede">${esc(P.lede)}</p>
<div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a><a class="ct-btn ct-btn--ghost" href="${P.map ? "#cities" : "#guide"}">${P.map ? "Pick your city" : "Read the guide"}</a></div>
<div class="ct-stickers"><span class="ct-sticker">0% commission</span><span class="ct-sticker">KYC-verified pros</span><span class="ct-sticker">Your number stays private</span></div></div></section>`;
    const secs = P.secs.map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((t) => `<p>${esc(t)}</p>`).join("")}`).join("");
    const links = P.links.map(([t, h]) => `<a class="ct-chip" href="${h}">${esc(t)}</a>`).join("");
    const kind = P.cityKind;
    const cityRow = kind ? `<section class="ct-sec ct-sec--white"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">By city</span><h2>${kind === "video" ? "Videographers" : "Wedding photographers"} in these cities</h2></div><div class="ct-chips">${live(kind).sort((a, b) => a.name.localeCompare(b.name)).map((c) => `<a class="ct-chip" href="${kind === "video" ? `/videographers/${c.slug}` : `/photographers/wedding/${c.slug}`}">${esc(c.name)}</a>`).join("")}</div></div></section>` : "";
    const guide = `<section class="ct-sec" id="guide"><div class="ct-wrap ct-guide"><div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(P.answer)}</p></div>${secs}<p class="ct-searches"><strong>Related:</strong> ${links}</p></div></section>`;
    const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], [P.h1.replace(/<[^>]+>/g, "")]])}${guide}${P.map ? mapBlock(list, { h2: "Tap your city. Meet your photographers." }) : ""}${cityRow}${noFeeBlock()}${faqBlock(P.faq)}${finalBlock("hub", { name: "your city" })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
    write(`${P.slug}.html`, setMeta(shell.top, meta) + main + (P.map ? shell.bottom.replace("</body>", '<script src="/assets/js/cities-map.js?v=2" defer></script></body>') : shell.bottom));
    n += 1;
  }
  return n;
}

/* ---------- founder-led service pages: 20 cities x 5 services, written by the founder ---------- */
const STEPS_STRIP = fs.readFileSync(path.join(__dirname, "data", "steps-strip.html"), "utf8").trim();
const FOUNDER = require("./data/founder-pages.json");
const FOUNDER_NAME = "G Sai Amarnath";
const FOUNDER_LINE = "Founder & CEO, Camartes Photography Ecosystem and Book A Shoot";
const F_SLUG = (page) => page.path.split("/").filter(Boolean);
const F_SVC = { "Wedding Photography": ["wedding", "wedding", "/wedding-photography"], "Candid Wedding Photography": ["candid", "wedding", "/candid-photography"], "Pre-Wedding Photography": ["prewedding", "prewedding", "/pre-wedding-photography"], "Maternity Photography": ["maternity", "maternity", "/maternity-photography"], "Product Photography": ["product", null, "/product-photography"] };
const slugOfCity = (n) => (LOC.locations.find((l) => l.name === n) || LOC.cities.find((l) => l.name === n) || { slug: n.toLowerCase().replace(/[^a-z]+/g, "-") }).slug;

function founderLinksBlock(cityName) {
  const pages = FOUNDER.filter((f) => f.city === cityName);
  if (!pages.length) return "";
  const chips = pages.map((f) => `<a class="ct-chip" href="${f.path}">${esc(f.service)} in ${esc(cityName)}</a>`).join("");
  return `<section class="ct-sec" id="founder-guides" aria-labelledby="fg-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">From the founder</span><h2 id="fg-h">Guides by ${FOUNDER_NAME} for ${esc(cityName)}</h2><p>${FOUNDER_NAME} has run a photography business for 12 years. These guides explain what to clarify before you book in ${esc(cityName)}.</p></div><div class="ct-chips">${chips}</div></div></section>`;
}

function writeFounderPages(shell, list) {
  let n = 0, indexed = 0;
  const bySlug = new Map(list.map((c) => [c.slug, c]));
  for (const f of FOUNDER) {
    const slug = slugOfCity(f.city);
    const c = bySlug.get(slug) || { name: f.city, slug, photo: null };
    const [kind, heroType, svcLink] = F_SVC[f.service];
    const live = Boolean(c.photo && c.photo.count > 0);
    // the wedding, pre-wedding and maternity topics already have a service page per city: keep these as support pages, not search results
    const duplicatesExisting = ["wedding", "prewedding", "maternity"].includes(kind) || (kind === "candid" && ["hyderabad", "bengaluru", "vijayawada", "visakhapatnam"].includes(slug));
    const noindex = !(live && !duplicatesExisting) && !process.env.INDEX_ALL_LOCATIONS;
    if (!noindex) indexed += 1;
    let title = `${f.service} in ${f.city} | Book A Shoot`;
    if (title.length > 60) title = `${f.service} in ${f.city}`;
    const desc = fitDesc(`${f.service} in ${f.city}: a founder's guide to what to ask, what to share and how to book. One request, zero commission, verified photographers.`);
    const shoot = heroType ? shootHero(heroType, `${slug}-${kind}`) : null;
    const img = shoot ? shoot.img : "heroes/photographers";
    const alt = shoot ? shoot.alt : `${f.service} in ${f.city}`;
    const faq = f.faq.map(([q, a]) => [q, a]);
    const sameCity = FOUNDER.filter((o) => o.city === f.city && o !== f);
    const crumbsList = [["Home", "/"], ["Photographers", "/photographers"], [f.city, `/photographers/${slug}`], [f.service]];
    const meta = {
      noindex, title, desc, path: f.path, og: shoot ? shoot.og : "heroes/photographers.jpg",
      schema: { "@context": "https://schema.org", "@graph": [
        { "@type": "Article", "@id": `${HOST}${f.path}#article`, headline: `${f.service} in ${f.city}`, description: desc, inLanguage: "en-IN", mainEntityOfPage: `${HOST}${f.path}`,
          author: { "@type": "Person", name: FOUNDER_NAME, jobTitle: "Founder & CEO", worksFor: { "@id": "https://bookashoot.online/#organization" } }, publisher: { "@id": "https://bookashoot.online/#organization" }, about: { "@type": "Service", name: f.service, areaServed: { "@type": "City", name: f.city } } },
        { "@type": "BreadcrumbList", itemListElement: crumbsList.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1] || f.path}` })) },
        { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      ] },
    };
    const paras = (a) => a.map((t) => `<p>${esc(t)}</p>`).join("");
    const hero = `<section class="ct-hero">${picture(img, alt, true)}<div class="ct-wrap"><span class="ct-hand">A founder&rsquo;s guide for ${esc(f.city)}</span>
<h1>${esc(f.service)} in <em>${esc(f.city)}</em></h1><p class="ct-hero__lede">${esc(`What to ask, what to share and how to book ${f.service.toLowerCase()} in ${f.city}, from someone who has run a photography business for 12 years.`)}</p>
<div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#founder-story">Read the founder&rsquo;s story</a></div>
<div class="ct-stickers"><span class="ct-sticker">0% commission</span><span class="ct-sticker">KYC-verified pros</span><span class="ct-sticker">Your number stays private</span></div></div></section>`;
    const byline = `<div class="ct-wrap"><p class="ct-byline"><span class="ct-byline__av" aria-hidden="true">GS</span><span>By <strong>${FOUNDER_NAME}</strong>, ${esc(FOUNDER_LINE)}<br>12 years of experience in running a photography business</span></p></div>`;
    const cards = live ? cardsBlock(heroType === "prewedding" ? "prewedding" : heroType === "maternity" ? "maternity" : "wedding", c, c.photo) : "";
    const story = `<section class="ct-sec ct-sec--peach" id="founder-story" aria-labelledby="fs-h"><div class="ct-wrap ct-guide"><span class="ct-hand">A founder&rsquo;s story</span><h2 id="fs-h">Why I wanted a better booking journey</h2><blockquote class="ct-founder"><p>${esc(f.story)}</p><footer>&mdash; ${FOUNDER_NAME}, ${esc(FOUNDER_LINE)}</footer></blockquote><p><a href="/about">About Book A Shoot and Camartes</a> &middot; <a href="/why-choose-us">Why choose Book A Shoot</a></p></div></section>`;
    const body = `<section class="ct-sec" aria-labelledby="fi-h"><div class="ct-wrap ct-guide"><h2 id="fi-h">${esc(f.findH)}</h2>${paras(f.intro)}<h2>What to clarify before you book</h2>${paras(f.clarify)}<h2>Book A Shoot for ${esc(f.service.toLowerCase())} in ${esc(f.city)}</h2>${paras(f.helps)}<p>Verified photographers from ${esc(f.city)} are registered on ${camartesLink}. Availability is confirmed for your exact date, time, location and scope, so always share them in your request.</p><h3>Questions to ask</h3><ul class="ct-list">${f.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul></div></section>`;
    const links = [[`Best photographers in ${f.city}`, `/photographers/${slug}`], [`${f.service} in India`, svcLink], ...sameCity.map((o) => [`${o.service} in ${o.city}`, o.path]), ["How it works", "/how-it-works"], ["Why choose Book A Shoot", "/why-choose-us"]];
    const linkRow = `<section class="ct-sec ct-sec--white"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Keep exploring</span><h2>More for ${esc(f.city)}</h2></div><div class="ct-chips">${links.map(([t, h]) => `<a class="ct-chip" href="${h}">${esc(t)}</a>`).join("")}</div></div></section>`;
    const main = `<main id="main" class="ct">${hero}${byline}${cards}${STEPS_STRIP}${body}${story}${noFeeBlock()}${faqBlock(faq)}${linkRow}${finalBlock("hub", { name: f.city })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
    write(`${f.path.replace(/^\//, "")}.html`, setMeta(shell.top, meta) + main + shell.bottom);
    n += 1;
  }
  console.log(`generate-city-pages: ${n} founder pages (${indexed} indexable)`);
  return n;
}

/* ---------- CamReels audience pages ---------- */
const AUD = require("./data/reel-audiences.js");
const STATIC_AUD = [["influencers", "Influencers"], ["content-creators", "Content creators"], ["vloggers", "Vloggers"], ["brand", "Brands"], ["advertisements", "Advertisements"], ["product", "Product shoots"], ["events", "Events"], ["weddings", "Weddings"]];
const STATIC_TITLES = { influencers: "Reels for Influencers | DSLR Reel Videographer", "content-creators": "Reels for Content Creators | Reel Videographer", vloggers: "Reels for Vloggers | DSLR Reel Videographer", brand: "Reels for Brands | Brand Reel Videographer", advertisements: "Reels for Advertisements | Ad Reel Videographer", product: "Reels for Product Shoots | Product Reel Videographer", events: "Reels for Events | Event Reel Videographer", weddings: "Reels for Weddings | Wedding Reel Videographer" };
const audienceLinks = (cur) => `<div class="ct"><section class="ct-sec ct-sec--white" id="reel-audiences" aria-labelledby="ra-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">CamReels for everyone</span><h2 id="ra-h">Reels for every kind of creator and business</h2><p>Pick your audience to see how CamReels works for you. Every reel is shot on a DSLR with a gimbal and edited, never only on a phone.</p></div><div class="ct-chips">${[...STATIC_AUD.map(([s, t]) => [s, t]), ...AUD.map((a) => [a.slug, a.label])].filter(([s]) => s !== cur).map(([s, t]) => `<a class="ct-chip" href="/camreels/${s}">Reels for ${esc(t)}</a>`).join("")}</div></div></section></div>`;

function reelCards(list, who) {
  const cities = list.filter((c) => c.video && c.video.count > 0).sort((a, b) => b.video.count - a.video.count).slice(0, 5);
  if (!cities.length) return "";
  // CamReels shows freelancers and studios side by side
  const pool = cities.flatMap((c) => (c.video.profiles || []).map((p) => ({ ...p, city: c.name })));
  const studios = pool.filter((p) => p.type === "studio"), free = pool.filter((p) => p.type !== "studio");
  const mixed = [];
  for (let i = 0; mixed.length < cities.length && (i < studios.length || i < free.length); i += 1) { if (free[i]) mixed.push(free[i]); if (studios[i] && mixed.length < cities.length) mixed.push(studios[i]); }
  const cards = cities.map((c, i) => card("video", mixed[i] ? mixed[i].city : c.name, (c.video.taglines || [])[0], mixed[i])).join("") + moreTile("verified reel videographers across India");
  return `<section class="ct-sec ct-sec--white ct-sec--tight" id="handpicked" aria-labelledby="hp-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">A few of the videographers on CamReels</span><h2 id="hp-h">Meet the photographers behind your ${esc(who)} reels</h2><p>Verified videographers from cities across India are on ${camartesLink}. Their names, faces and work stay private until one of them accepts <em>your</em> request, so your phone never rings with strangers.</p></div><div class="ct-cards">${cards}</div><div class="ct-reassure"><p><strong>You don&rsquo;t have to worry.</strong> Share your reel idea and budget only once, and we give you the best handpicked reel videographers for it. No searching, no bargaining, no spam calls.</p><a class="ct-btn ct-btn--big" href="${LOGIN}">Get my handpicked videographers ${arrow}</a></div></div></section>`;
}

function writeAudiencePages(shell, list) {
  let n = 0;
  AUD.forEach((a, i) => {
    const path_ = `/camreels/${a.slug}`;
    const faq = [...a.faq, ["Does Book A Shoot charge a commission?", "No. Zero commission, no platform fee and no GST from Book A Shoot. You pay your videographer directly."]];
    const meta = { title: a.title, desc: fitDesc(a.desc), path: path_, og: "heroes/camreels.jpg", schema: { "@context": "https://schema.org", "@graph": [
      { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: a.title, description: a.desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, publisher: { "@id": "https://bookashoot.online/#organization" } },
      { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["CamReels", "/camreels"], [a.label, path_]].map((b, k) => ({ "@type": "ListItem", position: k + 1, name: b[0], item: `${HOST}${b[1]}` })) },
      { "@type": "FAQPage", mainEntity: faq.map(([q, an]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: an } })) } ] } };
    const hero = `<section class="ct-hero">${picture(`camreels/${a.img}`, `Reel videographer shooting for ${a.label.toLowerCase()}`, true)}<div class="ct-wrap"><span class="ct-live"><i></i>CamReels</span><br><span class="ct-hand">${esc(a.hand)}</span>
<h1>${a.h1}</h1><p class="ct-hero__lede">${esc(a.lede)}</p><div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start my reel request ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#why">See what you get</a></div>
<div class="ct-stickers"><span class="ct-sticker">DSLR + gimbal</span><span class="ct-sticker">Never only a phone</span><span class="ct-sticker">0% commission</span><span class="ct-sticker">Verified videographers</span></div></div></section>`;
    const body = `<section class="ct-sec" id="why"><div class="ct-wrap ct-guide"><div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(`To book a reel videographer for ${a.label.toLowerCase()}, share your idea, number of reels and budget on Book A Shoot. Verified CamReels videographers matched to your budget and location accept, up to six can reply, and you confirm one. Every reel is shot on a DSLR with a gimbal and edited.`)}</p></div>
<h2>Reels for ${esc(a.label.toLowerCase())}, done properly</h2><p>${esc(a.p1)}</p><p>${esc(a.p2)}</p>
<h2>What your reel photographers can shoot</h2><ul class="ct-list">${a.gets.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>
<p class="ct-searches"><strong>Also see:</strong> <a href="/camreels">CamReels</a> &middot; <a href="/how-it-works">How it works</a> &middot; <a href="/why-choose-us">Why choose Book A Shoot</a> &middot; <a href="/videographers-near-me">Videographers near me</a></p></div></section>`;
    const main = `<main id="main" class="ct">${hero}${reelCards(list, a.label.toLowerCase())}${crumbs([["Home", "/"], ["CamReels", "/camreels"], [`Reels for ${a.label}`]])}${body}${noFeeBlock()}${audienceLinks(a.slug).replace(/^<div class="ct">|<\/div>$/g, "")}${faqBlock(faq)}${finalBlock("reels", { name: "your brand" })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
    write(`camreels/${a.slug}.html`, setMeta(shell.top, meta) + main + shell.bottom);
    n += 1;
  });
  // existing static audience pages and the CamReels hub: sharper titles, videographer profiles after the hero, links to every audience
  for (const [slug, label] of STATIC_AUD) {
    const rel = `camreels/${slug}.html`;
    if (!exists(rel)) continue;
    let html = read(path.join(SRC, rel));
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(STATIC_TITLES[slug])}</title>`).replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*(")/g, `$1${esc(STATIC_TITLES[slug])}$2`);
    html = injectAfterHero(html, reelCards(list, label.toLowerCase()));
    html = injectInto(html, audienceLinks(slug).replace(/^<div class="ct">|<\/div>$/g, ""), "reel-audiences");
    write(rel, html);
    n += 1;
  }
  if (exists("camreels.html")) {
    let html = read(path.join(SRC, "camreels.html"));
    html = injectInto(html, audienceLinks("").replace(/^<div class="ct">|<\/div>$/g, ""), "reel-audiences");
    write("camreels.html", html);
  }
  return n;
}

/* ---------- ranking-intent pages: top 10 and affordable, for main cities and every state ---------- */
const RANK = { cities: new Map(), states: new Map() };
/* ---------- main-city packs: local, kind-specific content so every page in a city says something different ---------- */
const MC = require("./data/main-cities.js");
const isMain = (slug) => Boolean(MC[slug]);
// Indexing tiers: a generated page is indexable only when it has enough substance to stand alone:
// the main cities (full local content) or a town with at least MIN_VERIFIED verified professionals of that kind.
const MIN_VERIFIED = 2;
const thin = (type, c, data) => type !== "state" && !c.stateLevel && !isMain(c.slug) && !(data && data.count >= MIN_VERIFIED);
const MAIN_ONLY = new Map(); // main cities with no verified member yet: still get every page, written honestly
const COORD = { chandigarh: [30.7333, 76.7794], indore: [22.7196, 75.8577], surat: [21.1702, 72.8311], guntur: [16.3067, 80.4365], udaipur: [24.5854, 73.7125], warangal: [17.9689, 79.5941], mysuru: [12.2958, 76.6394], thiruvananthapuram: [8.5241, 76.9366], rajahmundry: [17.0005, 81.804], madurai: [9.9252, 78.1198], goa: [15.4909, 73.8278], tirupati: [13.6288, 79.4192], coimbatore: [11.0168, 76.9558] };
const andList = (a) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const hashOf = (s) => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const pickOf = (arr, key) => arr[hashOf(key) % arr.length];
const OFF = { hub: 0, wedding: 1, video: 0, reels: 2, top10: 3, affordable: 1, budget: 4 };
const rot = (a, n) => (a.length ? [...a.slice(n % a.length), ...a.slice(0, n % a.length)] : a);
const POOLS = {
  video: ["camreels/h-events", "camreels/h-weddings", "camreels/h-hub", "camreels/h-brand", "camreels/h-product"],
  affordable: ["services/gettogether", "services/birthday", "services/housewarming", "services/pooja", "services/anniversary"],
  budget: ["home/occ-04", "home/occ-08", "home/occ-10", "home/occ-12", "home/occ-01", "home/occ-03"],
  top10: ["services/reception", "services/sangeet", "services/engagement", "services/corporate", "services/groom", "services/bride"],
  hub: ["home/occ-05", "home/occ-07", "home/occ-09", "home/occ-06"],
};
function kindHero(kind, slug) {
  const n = kind === "top10" ? 2 : kind === "video" ? 2 : 1;
  if ((kind === "top10" || kind === "video" || kind === "hub") && exists(`assets/img/opt/cities/${slug}-${n}-960w.webp`)) return `cities/${slug}-${n}`;
  return pickOf(POOLS[kind] || POOLS.hub, `${kind}:${slug}`);
}
const cta = (t = "Start booking") => `<p class="ct-cta-row"><a class="ct-btn ct-btn--big" href="${LOGIN}">${t} ${arrow}</a></p>`;
const head = (hand, h2, p) => `<div class="ct-head"><span class="ct-hand">${esc(hand)}</span><h2>${h2}</h2>${p ? `<p>${p}</p>` : ""}</div>`;

const NOTES = require("./data/city-notes.js");
const NOTE_KEYS = { hub: ["plan", "pick"], wedding: ["plan", "travel"], video: ["film", "travel"], reels: ["social", "film"], top10: ["pick", "plan"], affordable: ["money", "travel"], budget: ["money", "pick"] };
const NOTE_HEADS = {
  plan: (n) => `Planning your event in ${n}`, pick: (n) => `Choosing a professional in ${n}`, travel: (n) => `Travel and timing in ${n}`,
  film: (n) => `Filming in ${n}`, social: (n) => `Content ideas for ${n}`, money: (n) => `Budget advice for ${n}`,
};
function localNotes(kind, c) {
  const N = NOTES[c.slug];
  if (!N) return "";
  return `<div class="ct-notes">${NOTE_KEYS[kind].map((k) => `<div class="ct-note"><h3>${esc(NOTE_HEADS[k](c.name))}</h3><p>${esc(N[k])}</p></div>`).join("")}</div>`;
}
const first = (s) => s.split(/(?<=[.!?])\s/)[0];
function cityFaqs(kind, c) {
  const f = MC[c.slug];
  if (!f) return [];
  const n = c.name, N = NOTES[c.slug] || {};
  const L = (a) => andList(a);
  const Q = {
    hub: [[`Where are the best places for a photo shoot in ${n}?`, `Popular choices are ${L(f.spots)}. Your photographer will suggest the best hour for each, since light and crowds change through the day.`], [`Can I get a photographer in ${n} who speaks my language?`, `Yes. Most requests in ${n} are in ${f.lang}, and you can name the language you prefer in your request so it is matched.`], [`How early should I book in ${n}?`, `${first(f.season)} Booking as soon as your date is fixed gives you the widest choice.`]],
    wedding: [[`When is the best season for a wedding photographer in ${n}?`, f.season], [`Which wedding venues in ${n} do photographers usually cover?`, `Teams regularly work at ${L(f.venues)}. Share yours so a photographer who knows the place is matched.`], [`Which rituals should I tell my ${n} wedding photographer about?`, `Share the order of ${L(f.customs.map((x) => x.split(",")[0].toLowerCase()))}, so each moment is covered.`]],
    video: [[`Which locations in ${n} work best for a wedding or event film?`, `${L(f.spots.slice(0, 4))} give strong backdrops. Ask your videographer about permissions, drone rules and the best hour to film.`], [`Do ${n} videographers also make corporate and brand films?`, `Yes. ${n} is a centre for ${f.industry}, and many videographers shoot company profiles, launches and product videos as well as weddings.`], [`What should I ask a ${n} videographer before accepting?`, N.film || `Ask about camera, audio, a backup plan and delivery time.`]],
    reels: [[`What reel ideas work well in ${n}?`, `Popular ideas include ${L(f.reels)}. Your videographer will plan the shots and the edit.`], [`Which businesses in ${n} use CamReels?`, `${n} is known for ${f.industry}, so creators, brands, cafes, clinics and boutiques all use reels to reach local customers.`], [`When is the best time to shoot reels in ${n}?`, `${first(f.season)} Golden hour at ${f.spots[0]} is a popular slot for light and mood.`]],
    top10: [[`How do I shortlist the best photographers in ${n}?`, N.pick || `Review full event galleries and ask how they handle your kind of event.`], [`What should I check for a ${n} wedding?`, `Check that they know ${f.customs[0].toLowerCase()} and venues such as ${f.venues[0]}.`]],
    affordable: [[`How can I keep a ${n} shoot affordable?`, N.money || `Choose the events you need and a simple team.`], [`Does the season change what I should plan in ${n}?`, `${first(f.season)} An off-peak date often gives you more choice for the same budget.`]],
    budget: [[`What changes the budget for a ${n} shoot?`, `The number of events, the venue area (${L(f.venues.slice(0, 2))}), whether you add videography or a drone, and how close your date is to the peak season.`], [`Which tier suits a ${n} event?`, `${N.money || "Match the tier to the real length of your events."} ${N.pick || ""}`.trim()]],
  };
  return Q[kind] || [];
}
const CITY_KINDS = [
  ["hub", "Best photographers", (s) => `/photographers/${s}`],
  ["wedding", "Best wedding photographers", (s) => `/photographers/wedding/${s}`],
  ["video", "Best videographers", (s) => `/videographers/${s}`],
  ["reels", "Reels videographers", (s) => `/camreels/${s}`],
  ["top10", "Top 10 photographers", (s) => `/photographers/top-10/${s}`],
  ["affordable", "Affordable photographers", (s) => `/photographers/affordable/${s}`],
  ["budget", "Budget friendly photographers", (s) => `/photographers/budget-friendly/${s}`],
];
function cityLinks(c, cur) {
  const f = MC[c.slug];
  return `<section class="ct-sec ct-sec--white" id="city-links" aria-labelledby="cl2-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">More for ${esc(c.name)}</span><h2 id="cl2-h">Every way to hire in ${esc(c.name)}</h2><p>${esc(f ? `Whether you need ${f.near ? `someone near ${f.near.split(",")[0]}, ` : ""}a wedding team, a film or a reel, pick the page that fits.` : "Pick the page that fits what you need.")}</p></div><div class="ct-chips">${CITY_KINDS.filter(([k]) => k !== cur).map(([, t, h]) => `<a class="ct-chip" href="${h(c.slug)}">${t} in ${esc(c.name)}</a>`).join("")}<a class="ct-chip" href="/photographers/locations">All cities</a></div></div></section>`;
}

function packBody(kind, c) {
  const f = MC[c.slug];
  const n = c.name;
  if (kind === "hub") {
    return `${head(`Where we shoot in ${n}`, `Best places for a photo shoot in ${esc(n)}`, esc(`Your photographer already knows ${n}'s light and its crowds. These are the places clients ask for most.`))}
<div class="ct-spots">${f.spots.map((s, i) => `<div class="ct-spot"><b>${i + 1}</b><span>${esc(s)}</span></div>`).join("")}</div>
<div class="ct-guide"><p>${esc(f.style)}</p><p>${esc(`Most requests in ${n} are in ${f.lang}, and you can say which language you want your photographer to speak when you send the request. ${f.season}`)}</p></div>${cta(`Find my ${n} photographer`)}`;
  }
  if (kind === "wedding") {
    return `${head(`A ${n} wedding, step by step`, `How wedding photography works in ${esc(n)}`, esc(f.style))}
<ol class="ct-tl">${f.customs.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
<div class="ct-guide"><h3>Season and light</h3><p>${esc(f.season)}</p><h3>Venues your photographer will know</h3><p>${esc(`Wedding teams in ${n} regularly work at ${andList(f.venues)}. Tell us your venue area in the request so we match people who know the access, the light and the timing there.`)}</p><h3>Portrait locations</h3><p>${esc(`For couple portraits, ${andList(f.spots.slice(0, 4))} are the usual choices.`)}</p></div>${cta(`Book my ${n} wedding photographer`)}`;
  }
  if (kind === "video") {
    return `${head(`Videography in ${n}`, `What the best videographers in ${esc(n)} shoot`, esc(`From a three-day wedding to a product film, ${n}'s best videographers work in very different ways. Match the style to the job.`))}
<div class="ct-grid3"><div class="ct-tile"><h3>Wedding films</h3><p>${esc(`A story, not a recording. Rituals such as ${f.customs[0].split(",")[0].toLowerCase()} and the moments around them, edited into a film you will rewatch.`)}</p></div><div class="ct-tile"><h3>Business and brand films</h3><p>${esc(`${n} runs on ${f.industry}. Company profiles, launches, interviews and product videos are shot to your brief and your deadline.`)}</p></div><div class="ct-tile"><h3>Events and edits</h3><p>${esc(`Birthdays, receptions, concerts and short social edits, with drone and gimbal cover where the venue allows.`)}</p></div></div>
<div class="ct-guide"><h3>Locations that film well</h3><p>${esc(`${andList(f.spots.slice(0, 5))} give strong backdrops and need planning. Ask your videographer about permissions, drone rules and the best hour to shoot.`)}</p><h3>Questions to ask before you accept</h3><ul class="ct-list"><li>${esc(`Have you filmed an event like mine in ${n} before?`)}</li><li>Which camera, lens and audio set-up will you bring?</li><li>How long until the first cut, and how many revisions are included?</li><li>${esc(`Do you have a backup videographer if something goes wrong on the day?`)}</li></ul></div>${cta(`Book my ${n} videographer`)}`;
  }
  if (kind === "reels") {
    const aud = [...STATIC_AUD.map(([s, t]) => [s, t]), ...AUD.map((a) => [a.slug, a.label])].slice(0, 10);
    return `${head(`Reel ideas in ${n}`, `Reels you can shoot in ${esc(n)}`, esc(`Every CamReels shoot uses a DSLR with a gimbal and a proper edit. Here are reel ideas that work in ${n}.`))}
<div class="ct-grid2">${f.reels.map((r) => `<div class="ct-tile"><h3>${esc(r[0].toUpperCase() + r.slice(1))}</h3><p>${esc(`Shot on location in ${n}, edited with a hook, a beat and a clear call to action, ready to post.`)}</p></div>`).join("")}</div>
<div class="ct-guide"><h3>Reels for every kind of creator and business</h3><div class="ct-chips">${aud.map(([s, t]) => `<a class="ct-chip" href="/camreels/${s}">Reels for ${esc(t)}</a>`).join("")}</div><p>${esc(`CamReels start from ₹4,000. Tell us what you are promoting in ${n}, and a verified videographer who knows the city plans the shots.`)}</p></div>${cta(`Get my ${n} reel shot`)}`;
  }
  if (kind === "top10") {
    const crit = [
      `Work from events like yours, not only a single viral shot`,
      `Familiarity with ${n} venues such as ${f.venues[0]}`,
      `Comfort with the rituals involved, for example ${f.customs[0].toLowerCase()}`,
      `A plan for ${f.season.split(".")[0].toLowerCase()}`,
      `Clear coverage hours, team size and delivery timeline in writing`,
    ];
    return `${head(`Judge it yourself`, `Five checks that matter in ${esc(n)}`, esc(`A top 10 list cannot know your date, venue or budget. These five checks can.`))}
<ol class="ct-checks">${crit.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
<div class="ct-guide"><p>${esc(`Book A Shoot does the first filtering for you: only KYC-verified, admin-approved photographers receive your request, and up to six who are free and interested accept. You compare them and choose. ${f.style}`)}</p></div>${cta(`Get my best six in ${n}`)}`;
  }
  if (kind === "affordable") {
    const lev = [
      `Pick the season: ${f.season.split(".")[0]}. Off-peak dates are easier to negotiate.`,
      `Cover only the rituals you need, such as ${f.customs.slice(0, 2).map((x) => x.split(",")[0].toLowerCase()).join(" and ")}.`,
      `Keep all events at one venue area instead of ${f.venues[0]} and ${f.venues[1] || "another part of the city"}.`,
      `Choose one lead photographer and one assistant instead of a full team.`,
      `Take edited digital delivery first and order the album later.`,
    ];
    return `${head(`Smart savings in ${n}`, `Five ways to keep your ${esc(n)} shoot affordable`, esc(`Affordable does not mean cutting quality. It means spending only where it shows.`))}
<ul class="ct-ticks">${lev.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<div class="ct-guide"><p>${esc(`Your budget is part of the request, so ${n} photographers see it before they accept. Nobody bargains afterwards, and because Book A Shoot takes zero commission, your full amount reaches the photographer.`)}</p></div>${cta(`Find affordable photographers in ${n}`)}`;
  }
  // budget
  return `${head(`Plan your budget in ${n}`, `Budget friendly photography in ${esc(n)}: pick your tier`, esc(`Choose a tier or enter your own amount. Photographers in ${n} see it before accepting.`))}
<div class="ct-tiers"><div class="ct-tier"><span>Essential</span><h3>Simple and focused</h3><p>One key event, one lead photographer, edited photos delivered digitally.</p></div><div class="ct-tier ct-tier--mid"><span>Signature</span><h3>The balanced choice</h3><p>More hours, more events, a second shooter or videography where needed.</p></div><div class="ct-tier"><span>Elite</span><h3>Everything covered</h3><p>Multi-day coverage, cinematic film, drone and premium albums.</p></div></div>
<div class="ct-guide"><h3>What changes the budget in ${esc(n)}</h3><ul class="ct-list"><li>${esc(`The number of events and how many days they run, for example ${f.customs[0].split(",")[0].toLowerCase()} on one day and the wedding on another.`)}</li><li>${esc(`Where you are: ${andList(f.venues.slice(0, 2))} can mean very different travel and timing.`)}</li><li>${esc(`Whether you add videography, a drone or an album.`)}</li><li>${esc(`Whether your date falls in peak season. ${f.season.split(".")[0]}.`)}</li></ul></div>${cta(`Set my ${n} budget`)}`;
}
// Neighbourhood wedding pages that exist as static pages for a city; linked from that city's wedding page.
function areaChips(kind, c) {
  if (kind !== "wedding") return "";
  const dir = path.join(SRC, "photographers", "wedding", c.slug);
  if (!fs.existsSync(dir)) return "";
  const items = fs.readdirSync(dir).filter((f) => f.endsWith(".html")).map((f) => f.replace(/\.html$/, "")).sort();
  if (!items.length) return "";
  const chips = items.map((a) => `<a class="ct-chip" href="/photographers/wedding/${c.slug}/${a}">${esc(a.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()))}</a>`).join("");
  return `<section class="ct-sec ct-sec--white ct-sec--tight"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">By area</span><h2>Wedding photographers by area in ${esc(c.name)}</h2><p>Pick the part of ${esc(c.name)} where your wedding is.</p></div><div class="ct-chips">${chips}</div></div></section>`;
}

function cityPack(kind, c) {
  if (!isMain(c.slug)) return "";
  return `<section class="ct-sec ct-pack ct-pack--${kind}" id="city-pack"><div class="ct-wrap">${packBody(kind, c)}${localNotes(kind, c)}</div></section>${areaChips(kind, c)}${cityLinks(c, kind)}`;
}

const RANK_KINDS = {
  top10: { dir: "top-10", label: "Top 10 photographers", title: (n) => `Top 10 Photographers in ${n}`, hand: "Honest about rankings", h1: (n) => `Top 10 photographers in <em>${esc(n)}</em>`, lede: (n) => `Lists of the top 10 are easy to publish and hard to trust. Here is how to find the right photographer in ${n}, and why you get six who said yes instead of ten who paid to be listed.`,
    desc: (n) => `Looking for the top 10 photographers in ${n}? Skip ranked lists. Share your shoot once and up to six verified photographers can accept. Zero commission.` },
  affordable: { dir: "affordable", label: "Affordable photographers", title: (n) => `Affordable Photographers in ${n}`, hand: "Budget friendly, honestly", h1: (n) => `Affordable photographers in <em>${esc(n)}</em>`, lede: (n) => `Affordable and budget friendly should mean a good fit for your budget, never a bad compromise. Set your budget once, and only photographers comfortable with it say yes.`,
    desc: (n) => `Find affordable photographers in ${n} and save where it counts. Smart ways to cut cost, no commission, so your full amount reaches the photographer.` },
  budget: { dir: "budget-friendly", cityOnly: true, label: "Budget friendly photographers", title: (n) => `Budget Friendly Photographers in ${n}`, hand: "Plan it before you book", h1: (n) => `Budget friendly photographers in <em>${esc(n)}</em>`, lede: (n) => `Choose Essential, Signature or Elite, or set your own amount, and see only photographers in ${n} who are happy to work within it.`,
    desc: (n) => `Budget friendly photographers in ${n}: pick a tier or your own amount, see what changes the budget locally, and book with zero commission.` },
};
function localContext(X) {
  const e = ED[X.slug];
  if (e) return `${e.lede} ${e.brief}`;
  const f = FOUNDER.find((o) => o.city === X.name);
  if (f) { const sent = f.intro[0].split(/(?<=\.)\s+/); return sent.slice(1, 3).join(" "); }
  return X.stateLevel ? `${X.name} is a large and varied market, so the same brief can mean different things in different towns. Name your exact city and venue in the request.` : `${X.name}${X.state ? ` in ${X.state}` : ""} has its own venues, travel times and celebration styles. Name your exact venue and area in the request so photographers can plan properly.`;
}
function rankSections(kind, X, nearby) {
  const n = X.name;
  if (isMain(X.slug) && !X.stateLevel) {
    const f = MC[X.slug];
    const lead = {
      top10: `Book A Shoot does not publish a ranked top 10 for ${n}. Share your shoot, date and budget once, and up to six verified, admin-approved photographers who are free and interested accept. You compare them and choose.`,
      affordable: `To find affordable photographers in ${n}, add your requirements once and pick a tier or your own amount. Photographers see it before accepting, so nobody bargains afterwards.`,
      budget: `To book a budget friendly photographer in ${n}, choose Essential, Signature or Elite, or enter your own amount. Only photographers comfortable with it accept.`,
    }[kind];
    return `<div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(lead)}</p></div><h2>${esc(n)}: what to know before you book</h2><p>${esc(localContext(X))}</p><p>${esc(f.style)}</p>${nearby.length ? `<h2>Hiring from nearby cities</h2><p>If you want more choice than ${esc(n)} alone offers, you can hire a team that travels from ${nearby.slice(0, 3).map((o) => `<a href="/photographers/${o.slug}">${esc(o.name)}</a>`).join(", ")}.</p>` : ""}`;
  }
  const nb = nearby.length ? `<h2>Hiring from nearby ${X.stateLevel ? "cities" : "cities"}</h2><p>${X.stateLevel ? `Verified photographers from these cities in ${esc(n)} are registered on ${camartesLink}` : `If you want more choice than ${esc(n)} alone offers, you can hire a team that travels from a nearby city`}. Pick one:</p><div class="ct-chips">${nearby.map((o) => `<a class="ct-chip" href="/photographers/${o.slug}">Photographers in ${esc(o.name)}</a>`).join("")}</div>` : "";
  if (kind === "top10") {
    const crit = ["Complete wedding or event galleries, not only a highlight reel", "Experience with your kind of event and your community's rituals", "A clear plan for team size, coverage hours and travel", "Honest talk about deliverables: edited photos, albums, delivery date", "Good light and sharp storytelling in both candid and traditional work", "Reviews and social media that match the portfolio", "Calm, courteous communication from the first message", "A fair scope for your budget, with nothing hidden"];
    return `<div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(`Book A Shoot does not publish a ranked top 10 for ${n}. Share your shoot, date and budget once, and your request goes to the best verified photographers matched to your budget and location. Up to six who are interested accept, and you compare their portfolios, social media and reviews before you confirm one.`)}</p></div>
<h2>Why we skip the ranked top 10 in ${esc(n)}</h2><p>Rankings often reflect who paid for a place, not who suits your shoot. A photographer who is perfect for a candid wedding may be wrong for a baby shoot or a corporate event. So instead of a list, you get the verified photographers who have already read your brief and said yes.</p>
<h2>What the best photographers in ${esc(n)} have in common</h2><ol class="ct-list ct-list--num">${crit.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
<h2>${esc(n)}: what to know before you book</h2><p>${esc(localContext(X))}</p>${nb}
<p class="ct-searches"><strong>Read next:</strong> <a href="/how-to-select-the-best-photographer">How to choose the best photographer</a> &middot; <a href="/how-it-works">How it works</a> &middot; <a href="/best-photographers-near-me">Best photographers near me</a></p>`;
  }
  if (kind === "budget") {
    return `<div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(`To book a budget friendly photographer in ${n}, send one request on Book A Shoot, choose Essential, Signature or Elite or enter your own amount, and photographers in ${n} who are comfortable with it accept. You then compare and choose.`)}</p></div>
<h2>How budget friendly differs from cheapest</h2><p>${esc(`The cheapest quote often leaves out hours, edits or delivery. A budget friendly booking in ${n} states what is covered before anyone accepts, so what you agree is what you get.`)}</p>
<h2>${esc(n)}: what to know before you book</h2><p>${esc(localContext(X))}</p>${nb}
<p class="ct-searches"><strong>Read next:</strong> <a href="/how-to-book">How to book</a> &middot; <a href="/why-choose-us">Why choose us</a> &middot; <a href="/photographers-under-budget">Photographer under budget</a></p>`;
  }
  const tips = ["Cover only the events you need photographed, and add the rest later", "Choose one lead photographer instead of a large team for smaller events", "Pick edited digital delivery now and an album later", "Shorten coverage hours to the key moments", "Skip add-ons you will not use, such as drone or LED walls", "Choose weekday or off-peak dates where your event allows", "Use the Essential tier as a starting point, then adjust your requirements"];
  return `<div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(`To find affordable photographers in ${n}, add your requirements on Book A Shoot and choose Essential, Signature or Elite, or enter your own budget. Only photographers who are comfortable with it accept, and because we take zero commission, your full budget reaches the photographer you pick.`)}</p></div>
<h2>What affordable really means</h2><p>Affordable is not the lowest quote. It is the best photographer your budget can reach, with no surprise charges. Your budget is part of the request that photographers read before accepting, so nobody has to bargain later. If your requirements are tight for the budget, the app tells you and lets you adjust or see the closest options.</p>
<h2>Seven ways to keep your ${esc(n)} shoot within budget</h2><ol class="ct-list ct-list--num">${tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
<h2>Where your money goes</h2><p>Book A Shoot charges you nothing: no commission, no platform fee, no GST from us. You pay your photographer directly, outside the app, so every rupee of your budget reaches them.</p>
<h2>${esc(n)}: what to know before you book</h2><p>${esc(localContext(X))}</p>${nb}
<p class="ct-searches"><strong>Read next:</strong> <a href="/affordable-photographers-near-me">Affordable photographers near me</a> &middot; <a href="/photographers-under-budget">Photographer under budget</a> &middot; <a href="/why-choose-us">Why choose us</a></p>`;
}
// a state-level ranking page is indexable when the state contains at least one main city
const stateHasMain = (X) => (X.kids || []).some((k) => isMain(k.slug)) || LOC.cities.some((c) => c.state === X.name && isMain(c.slug)) || Object.keys(MC).some((slug) => (locBySlug.get(slug) || {}).state === X.name);
function writeRankPages(shell, list, stateChildren) {
  const byS = new Map([...list, ...MAIN_ONLY.values()].map((c) => [c.slug, c]));
  const liveC = (c) => Boolean(c && c.photo && c.photo.count > 0);
  const slugs = new Set([...Object.keys(MC), ...LOC.cities.map((x) => x.slug), ...Object.keys(ED), ...list.filter(liveC).map((c) => c.slug)]);
  let n = 0, indexed = 0;
  const targets = [];
  for (const slug of slugs) {
    const L = locBySlug.get(slug) || LOC.cities.find((x) => x.slug === slug);
    const c = byS.get(slug);
    const name = c ? c.name : L ? L.name : MC[slug] ? MC[slug].name : null;
    if (!name) continue;
    targets.push({ name, slug, state: (L && L.state) || (c && c.state) || null, c, live: liveC(c) });
  }
  for (const st of LOC.states) targets.push({ name: st.name, slug: st.slug, stateLevel: true, live: (stateChildren.get(st.name) || []).some((k) => k.live), kids: (stateChildren.get(st.name) || []).filter((k) => k.live) });
  for (const kind of Object.keys(RANK_KINDS)) {
    const K = RANK_KINDS[kind];
    for (const X of targets) {
      if (K.cityOnly && (X.stateLevel || !isMain(X.slug))) continue;
      const path_ = X.stateLevel ? `/photographers/${K.dir}/state/${X.slug}` : `/photographers/${K.dir}/${X.slug}`;
      const baseT = X.stateLevel ? `${K.title(X.name)}, India` : K.title(X.name);
      let title = `${baseT} | Book A Shoot`;
      if (title.length > 60) title = baseT.length <= 60 ? baseT : K.title(X.name);
      const noindex = !(isMain(X.slug)) && !process.env.INDEX_ALL_LOCATIONS;
      if (!noindex) indexed += 1;
      const nearby = X.stateLevel ? X.kids.slice(0, 12) : (X.c ? list.filter((o) => o.slug !== X.slug && liveC(o)).map((o) => ({ ...o, d: km(X.c, o) })).sort((a, b) => a.d - b.d).slice(0, 6) : (stateChildren.get(X.state) || []).filter((k) => k.live && k.slug !== X.slug).slice(0, 6));
      const faqBase = kind === "top10"
        ? [[`Who are the top 10 photographers in ${X.name}?`, `Book A Shoot does not rank photographers. You receive up to six verified photographers who read your request and accepted it, and you choose one.`], [`How do I choose the best photographer in ${X.name}?`, `Compare complete galleries, social media and reviews, check they have handled events like yours, and agree scope and deliverables in chat before confirming.`], [`Are the photographers verified?`, `Yes. Every photographer is KYC-verified on Camartes.`], [`Does Book A Shoot charge a commission?`, `No. Zero commission, no platform fee and no GST. You pay your photographer directly.`]]
        : [[`How do I find an affordable photographer in ${X.name}?`, `Add your requirements, then choose Essential, Signature or Elite, or enter your own budget. Photographers see it before accepting.`], [`Is cheap the same as affordable?`, `No. Affordable means the best photographer your budget can reach with no surprise charges. Compare scope, hours and deliverables, not the headline amount.`], [`Does Book A Shoot add fees to my budget?`, `No. There is no commission, platform fee or GST from us. Your full budget goes to the photographer.`], [`Can I negotiate the price?`, `You do not need to. Photographers see your requirements and budget before they accept, and only accept if they are comfortable.`]];
      const faq = !X.stateLevel && isMain(X.slug) ? [...cityFaqs(kind, X), ...faqBase.slice(0, 2)] : faqBase;
      const meta = { noindex, title, desc: fitDesc(K.desc(X.name)), path: path_, og: "heroes/photographers.jpg", schema: { "@context": "https://schema.org", "@graph": [
        { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: title, description: K.desc(X.name), inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, publisher: { "@id": "https://bookashoot.online/#organization" } },
        { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Photographers", "/photographers"], [X.name, X.stateLevel ? `/photographers/state/${X.slug}` : `/photographers/${X.slug}`], [K.label, path_]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
        { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) } ] } };
      const hero = `<section class="ct-hero">${picture(X.stateLevel ? "heroes/photographers" : kindHero(kind, X.slug), `${K.label} in ${X.name}`, true)}<div class="ct-wrap"><span class="ct-hand">${esc(K.hand)}</span><h1>${K.h1(X.name)}</h1><p class="ct-hero__lede">${esc(K.lede(X.name))}</p><div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#guide">Read the guide</a></div><div class="ct-stickers"><span class="ct-sticker">0% commission</span><span class="ct-sticker">KYC-verified pros</span><span class="ct-sticker">Your number stays private</span></div></div></section>`;
      const cards = X.c && (X.live || isMain(X.slug)) ? cardsBlock("hub", X.c, X.c.photo, kind) : "";
      const body = `<section class="ct-sec" id="guide"><div class="ct-wrap ct-guide">${rankSections(kind, X, nearby)}</div></section>${X.stateLevel ? "" : cityPack(kind, X)}`;
      const other = kind === "top10" ? "affordable" : "top10"; // main cities get the full link set from cityPack
      const links = [[`Best photographers in ${X.name}`, X.stateLevel ? `/photographers/state/${X.slug}` : `/photographers/${X.slug}`], [`${RANK_KINDS[other].label} in ${X.name}`, X.stateLevel ? `/photographers/${RANK_KINDS[other].dir}/state/${X.slug}` : `/photographers/${RANK_KINDS[other].dir}/${X.slug}`], ["All locations", "/photographers/locations"], ["How to book", "/how-to-book"]];
      const linkRow = isMain(X.slug) && !X.stateLevel ? "" : `<section class="ct-sec ct-sec--white"><div class="ct-wrap"><div class="ct-chips">${links.map(([t, h]) => `<a class="ct-chip" href="${h}">${esc(t)}</a>`).join("")}</div></div></section>`;
      const main = `<main id="main" class="ct">${hero}${cards}${STEPS_STRIP}${crumbs([["Home", "/"], ["Photographers", "/photographers"], [X.name, X.stateLevel ? `/photographers/state/${X.slug}` : `/photographers/${X.slug}`], [K.label]])}${body}${noFeeBlock()}${faqBlock(faq)}${linkRow}${finalBlock("hub", { name: X.name })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
      write(`${path_.replace(/^\//, "")}.html`, setMeta(shell.top, meta) + main + shell.bottom);
      (X.stateLevel ? RANK.states : RANK.cities).set(X.slug, true);
      n += 1;
    }
  }
  console.log(`generate-city-pages: ${n} ranking pages (${indexed} indexable)`);
  return n;
}

function rankLinksBlock(c) {
  const st = c.stateLevel;
  if (!st && isMain(c.slug)) return "";
  if (!(st ? RANK.states : RANK.cities).has(c.slug)) return "";
  const b = st ? "/state" : "";
  return `<section class="ct-sec" id="rank-links" aria-labelledby="rk-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Compare your options</span><h2 id="rk-h">Top and affordable photographers in ${esc(c.name)}</h2></div><div class="ct-chips"><a class="ct-chip" href="/photographers/top-10${b}/${c.slug}">Top 10 photographers in ${esc(c.name)}</a><a class="ct-chip" href="/photographers/affordable${b}/${c.slug}">Affordable photographers in ${esc(c.name)}</a></div></div></section>`;
}

/* ---------- the map page: how photographers are selected, verified and matched ---------- */
function writeMapPage(shell, list) {
  const live = list.filter((c) => (c.photo && c.photo.count > 0) || (c.video && c.video.count > 0)).sort((a, b) => a.name.localeCompare(b.name));
  const N = `${Math.floor(live.length / 10) * 10}+`;
  const title = `Handpicked Photographers from ${N} Cities | Book A Shoot`;
  const desc = `Photographers from ${N} Indian cities, KYC-verified and approved by the Camartes admin team. See how we verify them and pick your best six.`;
  const path_ = "/handpicked-photographers";
  const faq = [
    ["How are photographers on Book A Shoot verified?", "Every photographer is a member of Camartes, a closed network. They verify their identity (Aadhaar through DigiLocker), and the Camartes admin team then reviews each profile by hand: address proof, references, portfolio and social links, and every service with its city and details. Only members the team approves can receive requests."],
    ["Can anyone sign up and receive bookings?", "No. Anyone can register, but nobody gets in just by signing up. Accounts are approved, asked for more information, put on hold or not approved. Only approved members receive requests, and an approved member can lose approval if reports show a problem."],
    ["How does Book A Shoot choose the six photographers for my request?", "Only approved, verified photographers are considered. Your request is matched on your budget, your location choice (event city, a specific area or another city), the services you asked for and your date. Up to six who read your brief accept. If someone declines or does not reply within an hour, the next best match is added."],
    ["Can I see the photographers before I send a request?", "Their names, photos and contact details stay private until they accept your request. This protects your privacy and theirs."],
    ["Do photographers pay to be ranked higher?", "No. Approval is the team's decision, not something that can be bought. Book A Shoot charges customers no commission or fee, and we do not publish a paid top 10 list."],
    ["Which cities are covered?", `Approved photographers from ${live.length} cities and towns are on the map right now, and it grows as more are approved. You can also hire a team that travels from another city.`],
  ];
  const meta = { title, desc, path: path_, og: "heroes/photographers.jpg", schema: { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, publisher: { "@id": "https://bookashoot.online/#organization" } },
    { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Handpicked photographers", path_]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
    { "@type": "ItemList", name: "Cities with verified photographers on Book A Shoot", numberOfItems: live.length, itemListElement: live.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, url: `${HOST}/photographers/${c.slug}` })) },
    { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) } ] } };
  const hero = `<section class="ct-hero">${picture("heroes/photographers", "Handpicked photographers across India", true)}<div class="ct-wrap"><span class="ct-live"><i></i>${live.length} cities live</span><br><span class="ct-hand">Every pin is a real town</span><h1>Handpicked photographers from <em>${N} cities</em></h1><p class="ct-hero__lede">Every photographer is KYC-verified and approved by hand by the Camartes admin team. See where they are, how we verify them and how we pick your best six.</p><div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#how">How we choose your six</a></div></div></section>`;
  const col = (h, t) => `<div class="ct-step"><h3>${h}</h3><p>${t}</p></div>`;
  const three = `<section class="ct-sec ct-sec--white" id="how"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Behind the pins</span><h2>How photographers get on the map, and into your top six</h2></div><div class="ct-steps">${col("1. A closed network", `Every photographer here belongs to ${camartesLink}, the Camartes Photography Ecosystem. Anyone can register, but nobody gets in because they signed up. Our admin team goes through each profile by hand.`)}${col("2. Verified and approved", "Identity is checked through Aadhaar on DigiLocker. The admin team then reviews the profile, address proof, references, portfolio, social links and every service. Only approved members can receive requests.")}${col("3. Your best six", "From approved photographers, your request is matched on budget, location, services and date. Up to six interested photographers accept, and anyone who declines or stays silent is replaced.")}</div></div></section>`;
  const detail = `<section class="ct-sec" aria-labelledby="dt-h"><div class="ct-wrap ct-guide"><h2 id="vf-h">The checks every photographer passes</h2><ol class="ct-list"><li><b>Identity.</b> Aadhaar is verified securely through DigiLocker (KYC).</li><li><b>Profile, address and references.</b> The admin team checks that the profile, address proof and references agree with each other.</li><li><b>Portfolio and social links.</b> The team looks at their pictures, showreel and social pages, so borrowed or thin portfolios are not approved.</li><li><b>Services.</b> Each service, its city and what is offered is reviewed manually, so every listing is real.</li><li><b>Equipment.</b> Gear is listed against serial numbers, and one serial number cannot be registered by two members.</li><li><b>Site verification.</b> Studios and other business members are visited in person by a Camartes field executive.</li><li><b>Hand-picked approval.</b> Only when the checks pass does the admin team approve the profile. Accounts that do not pass are put on hold, asked for more information or not approved, and an approved member can lose approval after a report.</li></ol><p>Read the full process on <a href="https://www.camartes.com/how-we-verify-members" rel="noopener">how Camartes verifies members</a> and <a href="https://www.camartes.com/trust-and-verification" rel="noopener">trust and verification</a>.</p><h2 id="dt-h">What decides who gets your request</h2><ul class="ct-list"><li><b>Your budget.</b> You choose Essential, Signature or Elite, or enter your own amount. Photographers see it before accepting, so nobody bargains afterwards.</li><li><b>Your location choice.</b> Photographers from your event city, a specific area, or another city whose team travels to you.</li><li><b>Your requirements.</b> Event type, number of days, photography and videography needs, add-ons and deliverables, entered once.</li><li><b>Your date and their response.</b> Photographers who read your brief and are free accept within an hour (9 AM to 9 PM IST). The next best match replaces anyone who declines or does not reply, up to six.</li></ul><h2>Why your phone stays quiet</h2><p>Your contact details do not go to everyone. Only photographers who accept your request can reach you, and their name, portfolio and social links unlock for you at the same moment. You compare, chat in the app, confirm one, and pay them directly. Book A Shoot takes zero commission.</p><h2>What we do not do</h2><p>Approval cannot be bought. We do not sell rankings, publish a paid top 10 or promise availability before a photographer accepts. We also do not show names, photos or contacts on public pages. That is deliberate, to protect your privacy and theirs.</p><p class="ct-searches"><strong>Read next:</strong> <a href="/how-to-book">How to book</a> &middot; <a href="/how-it-works">How it works</a> &middot; <a href="/why-choose-us">Why choose us</a> &middot; <a href="/how-to-select-the-best-photographer">How to choose the best photographer</a> &middot; <a href="/photographers/locations">All states and cities</a></p></div></section>`;
  const cityList = `<section class="ct-sec ct-sec--white" aria-labelledby="cl-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">The full list</span><h2 id="cl-h">Cities with verified photographers right now</h2></div><div class="ct-chips">${live.map((c) => `<a class="ct-chip" href="/photographers/${c.slug}">Photographers in ${esc(c.name)}</a>`).join("")}</div></div></section>`;
  const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], ["Handpicked photographers"]])}${mapBlock(list, { h2: `Handpicked photographers from ${N} cities` })}${three}${detail}${cityList}${noFeeBlock()}${faqBlock(faq)}${finalBlock("hub", { name: "your city" })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
  write("handpicked-photographers.html", setMeta(shell.top, meta) + main + shell.bottom.replace("</body>", '<script src="/assets/js/cities-map.js?v=2" defer></script></body>'));
  return 1;
}

/* ---------- best photographers online: the pan-India page ---------- */
function writeBestOnlinePage(shell, list) {
  const live = list.filter((c) => c.photo && c.photo.count > 0);
  const bySlug = new Map(live.map((c) => [c.slug, c]));
  const path_ = "/best-photographers-online";
  const title = "Best Photographers Online in India | Book A Shoot";
  const desc = "Book the best photographers online anywhere in India. Verified, admin-approved pros, your best six matched to your budget. Zero commission, private number.";
  const REGIONS = [
    ["South India", ["hyderabad", "bengaluru", "chennai", "kochi", "coimbatore", "vijayawada", "visakhapatnam", "mysuru", "tirupati", "thiruvananthapuram", "kozhikode", "madurai", "guntur", "rajahmundry", "warangal"]],
    ["West India", ["mumbai", "pune", "ahmedabad", "surat", "nagpur", "nashik", "goa", "vadodara", "kolhapur", "rajkot"]],
    ["North India", ["delhi", "jaipur", "lucknow", "chandigarh", "gurugram", "noida", "dehradun", "amritsar", "agra", "kanpur", "varanasi", "ludhiana"]],
    ["East and Central India", ["kolkata", "bhubaneswar", "patna", "ranchi", "guwahati", "bhopal", "indore", "raipur", "jamshedpur", "siliguri", "cuttack"]],
  ];
  const regionBlocks = REGIONS.map(([name, slugs]) => {
    const cs = slugs.map((x) => bySlug.get(x)).filter(Boolean);
    if (!cs.length) return "";
    return `<div class="ct-region"><h3>Best photographers in ${esc(name)}</h3><p>Verified photographers are on Camartes in ${cs.slice(0, 4).map((c) => esc(c.name)).join(", ")} and more. Pick your city to see who is there.</p><div class="ct-chips">${cs.map((c) => `<a class="ct-chip" href="/photographers/${c.slug}">Photographers in ${esc(c.name)}</a>`).join("")}</div></div>`;
  }).join("");
  const pick = ["hyderabad", "mumbai", "delhi", "bengaluru", "chennai", "kolkata", "pune", "kochi", "jaipur", "lucknow"].map((x) => bySlug.get(x)).filter(Boolean).slice(0, 5);
  const cards = pick.map((c) => `<a class="ct-cardlink" href="/photographers/${c.slug}" aria-label="Photographers in ${esc(c.name)}">${card("photo", c.name, (c.photo.taglines || [])[0], null, true)}</a>`).join("") + moreTile("in cities across India");
  const TYPES_LIST = [
    ["Wedding photography", "/wedding-photography"], ["Pre-wedding shoots", "/pre-wedding-photography"], ["Candid photography", "/candid-photography"],
    ["Wedding cinematography", "/wedding-cinematography"], ["Birthday photography", "/birthday-photography"], ["Maternity shoots", "/maternity-photography"],
    ["Newborn and baby shoots", "/newborn-photography"], ["Corporate events", "/corporate-event-photography"], ["Event videography", "/event-videography"],
    ["Fashion and portfolio", "/fashion-photography"], ["Product photography", "/product-photography"], ["Custom events", "/custom-event-photography"],
    ["CamReels for creators", "/camreels"], ["All wedding events in one request", "/book-all-wedding-events"],
  ];
  const faq = [
    ["Where can I find the best photographers online in India?", "On Book A Shoot. Tell us your event, city and budget once, and we match you with the best six verified photographers from Camartes. You can book from anywhere, for an event in any city."],
    ["How do you make sure the photographers are good?", "Every photographer on Camartes is KYC-verified through DigiLocker, and the admin team reviews their profile, portfolio, social links and services by hand before approving them. Only approved members receive requests."],
    ["Can I book a photographer in another city online?", "Yes. Choose your event city, a specific area, or another city whose team will travel. Photographers see your location choice before they accept."],
    ["Do I pay a commission or platform fee?", "No. Book A Shoot charges customers zero commission and no platform fee. You pay the photographer directly."],
    ["Will I get spam calls?", "No. Your number goes only to photographers who accept your request. Names, portfolios and contact details stay locked until then."],
    ["Which types of photography can I book?", "Weddings, pre-wedding, candid, cinematography, birthdays, maternity, newborn, corporate events, fashion, product, custom events, and reels for creators with CamReels."],
  ];
  const meta = { title, desc, path: path_, og: "heroes/photographers.jpg", schema: { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, publisher: { "@id": "https://bookashoot.online/#organization" } },
    { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Best photographers online", path_]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
    { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) } ] } };
  const cta = (t) => `<p class="ct-cta-row"><a class="ct-btn ct-btn--big" href="${LOGIN}">${t} ${arrow}</a></p>`;
  const hero = `<section class="ct-hero">${picture("heroes/photographers", "Best photographers online in India", true)}<div class="ct-wrap"><span class="ct-hand">All over India, one request</span><h1>Best photographers <em>online</em> in India</h1><p class="ct-hero__lede">Tell us your shoot and budget once. We find the best six verified, admin-approved photographers for you, in any city, with zero commission and no spam calls.</p><div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Find my best six ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#cities">See the cities</a></div><div class="ct-stickers"><span class="ct-sticker">0% commission</span><span class="ct-sticker">KYC-verified pros</span><span class="ct-sticker">Your number stays private</span></div></div></section>`;
  const intro = `<section class="ct-sec" aria-labelledby="in-h"><div class="ct-wrap ct-guide"><div class="ct-answer"><span class="ct-hand">The quick answer</span><p>The best way to book a photographer online in India is to send one request and let verified photographers come to you. Book A Shoot, powered by ${camartesLink}, matches your event, budget and location with the best six approved photographers, who accept only if your brief suits them.</p></div><h2 id="in-h">Why photographers on Book A Shoot are the best</h2><ul class="ct-list"><li><b>Closed network.</b> Nobody gets in just by signing up. The Camartes admin team goes through every profile by hand.</li><li><b>KYC-verified.</b> Identity is verified through Aadhaar on DigiLocker before a photographer can receive any request.</li><li><b>Portfolio and services checked.</b> Pictures, social links and each service are reviewed, so every listing is real.</li><li><b>Matched, not listed.</b> You do not scroll through hundreds of profiles. You get the best six for your budget, place and date.</li><li><b>Private.</b> Your number goes only to photographers who accept.</li><li><b>Zero commission.</b> You pay the photographer directly.</li></ul>${cta("Start booking")}<p><a href="/handpicked-photographers">See how we verify photographers</a> &middot; <a href="/why-choose-us">Why choose us</a> &middot; <a href="/how-to-select-the-best-photographer">How to choose the best photographer</a></p></div></section>`;
  const profiles = `<section class="ct-sec ct-sec--white ct-sec--tight" id="handpicked" aria-labelledby="hp-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">A few pros from across India</span><h2 id="hp-h">Meet the <span class="ct-squiggle">photographers</span> in cities near you</h2><p>Verified photographers from different cities are on Camartes. Names, faces and work stay private until one accepts <em>your</em> request. Tap a city to see more.</p></div><div class="ct-cards">${cards}</div><div class="ct-reassure"><p><strong>You don&rsquo;t have to worry.</strong> Enter your budget and requirements only once, and we give you the best handpicked photographers for them. No searching, no bargaining, no spam calls.</p><a class="ct-btn" href="${LOGIN}">Get my handpicked photographers ${arrow}</a></div></div></section>`;
  const regions = `<section class="ct-sec" aria-labelledby="rg-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">All over India</span><h2 id="rg-h">Best photographers in every part of India</h2></div>${regionBlocks}<p class="ct-searches"><strong>More:</strong> <a href="/photographers/locations">All states, cities and towns</a> &middot; <a href="/photographers-near-me">Photographers near me</a> &middot; <a href="/top-10-photographers">Top 10 photographers</a> &middot; <a href="/affordable-photographers-near-me">Affordable photographers</a> &middot; <a href="/wedding-photographers-near-me">Wedding photographers</a> &middot; <a href="/videographers-near-me">Videographers</a></p></div></section>`;
  const types = `<section class="ct-sec ct-sec--white" aria-labelledby="ty-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Every kind of shoot</span><h2 id="ty-h">Types of photography you can book</h2><p>Whatever the occasion, one request reaches photographers who do exactly that work.</p></div><div class="ct-chips">${TYPES_LIST.map(([t, h]) => `<a class="ct-chip" href="${h}">${esc(t)}</a>`).join("")}</div>${cta("Book my shoot")}</div></section>`;
  const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], ["Best photographers online"]])}${intro}${profiles}${STEPS_STRIP}${mapBlock(list, { h2: "Best photographers from cities all over India" })}${regions}${types}${noFeeBlock()}${faqBlock(faq)}${finalBlock("hub", { name: "your city" })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
  write("best-photographers-online.html", setMeta(shell.top, meta) + main + shell.bottom.replace("</body>", '<script src="/assets/js/cities-map.js?v=2" defer></script></body>'));
  return 1;
}

async function main() {
  const { list, haveCounts } = await loadData();
  if (!list.length) {
    console.log("generate-city-pages: no towns available, nothing to build.");
    return;
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const shell = parseShell();
  let made = 0;

  // pan-India keyword framework: attach states to the live towns, and prepare places the live list does not have yet
  const memberBySlug = new Map(list.map((c) => [c.slug, c]));
  const isLive = (m) => Boolean(m && ((m.photo && m.photo.count > 0) || (m.video && m.video.count > 0)));
  const stateChildren = new Map(LOC.states.map((st) => [st.name, []]));
  for (const [slug, L] of locBySlug) {
    const m = memberBySlug.get(slug);
    if (m) m.state = L.state;
    stateChildren.get(L.state).push({ name: L.name, slug, live: isLive(m) });
  }
  const stateInfo = (name) => ({ live: (stateChildren.get(name) || []).filter((n) => n.live) });
  const extras = [];
  for (const [slug, L] of locBySlug) {
    if (memberBySlug.has(slug) || exists(`photographers/${slug}.html`)) continue;
    const sibs = stateChildren.get(L.state).filter((n) => n.slug !== slug);
    extras.push({ name: L.name, slug, state: L.state, extra: true, photo: null, video: null, nearList: sibs.slice(0, 6) });
  }
  const inList = new Set(list.map((c) => c.slug));
  for (const slug of Object.keys(MC)) {
    if (inList.has(slug)) continue;
    const L = locBySlug.get(slug);
    const [lat, lon] = COORD[slug] || [20.5, 78.9];
    MAIN_ONLY.set(slug, { name: MC[slug].name, slug, state: L ? L.state : null, lat, lon, photo: null, video: null, extra: true, mainIndex: true, nearList: extras.find((e) => e.slug === slug)?.nearList || [] });
  }
  for (let i = extras.length - 1; i >= 0; i -= 1) if (MAIN_ONLY.has(extras[i].slug)) extras.splice(i, 1);
  let injected = 0;
  made += writeRankPages(shell, list, stateChildren);
  const deep = require("./deep-pages.js")({ shell, list, write, setMeta, picture, esc, card, moreTile, STEPS_STRIP, noFeeBlock, crumbs, faqBlock, HOST, LOGIN, arrow, fitDesc, MC, andList, rot, exists });
  made += deep.made;
  {
    // search index for the place search box: states, cities and towns, localities
    const items = [];
    const seen = new Set();
    const add = (n, t, u, s, l) => { const k = t + u; if (seen.has(k)) return; seen.add(k); items.push({ n, t, u, ...(s ? { s } : {}), ...(l ? { l: 1 } : {}) }); };
    for (const st of LOC.states) add(st.name, "State", `/photographers/state/${st.slug}`, null, (stateChildren.get(st.name) || []).some((k) => k.live));
    const cityState = (slug) => { const L = locBySlug.get(slug); return L ? L.state : null; };
    for (const c of list) add(c.name, "City", `/photographers/${c.slug}`, c.state || cityState(c.slug), true);
    for (const c of extras) add(c.name, "City", `/photographers/${c.slug}`, c.state, false);
    for (const c of MAIN_ONLY.values()) add(c.name, "City", `/photographers/${c.slug}`, c.state, false);
    for (const [slug, L] of locBySlug) add(L.name, "City", `/photographers/${slug}`, L.state, false);
    const { CITY_SLUGS: DCS, LOCALITIES: DLOC } = require("./data/deep-places.js");
    for (const cs of DCS) for (const l of DLOC[cs]) add(l.n, "Area", `/photographers/near-me/${cs}/${l.s}`, MC[cs].name, true);
    write("assets/data/places.json", JSON.stringify(items));
  }
  if (exists("guides.html")) {
    const chipsHtml = Object.entries(deep.guideList).flatMap(([cs, g]) => g.map(([h, t]) => `<a class="ct-chip" href="${h}">${esc(t)}</a>`)).join("");
    const block = `<section class="ct-sec ct-sec--white" id="city-guides" aria-labelledby="cg-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">City guides</span><h2 id="cg-h">Photography guides for Hyderabad, Bengaluru, Vijayawada and Visakhapatnam</h2></div><div class="ct-chips">${chipsHtml}</div></div></section>`;
    write("guides.html", injectInto(read(path.join(SRC, "guides.html")), block, "city-guides"));
  }

  const plan = (c) => {
    const photo = c.photo && c.photo.count > 0;
    const video = c.video && c.video.count > 0;
    const main = isMain(c.slug);
    return {
      hub: true,
      wedding: photo || main,
      prewedding: photo,
      haldi: photo,
      maternity: photo,
      baby: photo,
      video: video || main,
      reels: video || main,
    };
  };

  const hasPage = {};
  for (const c of [...list, ...MAIN_ONLY.values()]) {
    const pl = plan(c);
    hasPage[c.slug] = {
      hub: true,
      wedding: pl.wedding || exists(`photographers/wedding/${c.slug}.html`),
      prewedding: pl.prewedding || exists(`photographers/pre-wedding/${c.slug}.html`),
      haldi: pl.haldi || exists(`photographers/haldi/${c.slug}.html`),
      maternity: pl.maternity || exists(`photographers/maternity/${c.slug}.html`),
      baby: pl.baby || exists(`photographers/baby/${c.slug}.html`),
      video: pl.video || exists(`videographers/${c.slug}.html`),
      reels: pl.reels || exists(`camreels/${c.slug}.html`),
    };
  }

  for (const c of [...list, ...MAIN_ONLY.values()]) {
    const near = list.filter((o) => o.slug !== c.slug).map((o) => ({ ...o, d: km(c, o) })).sort((a, b) => a.d - b.d).slice(0, 6);
    const pl = plan(c);
    c.stateInfo = c.state ? stateInfo(c.state) : null;
    const jobs = [
      ["hub", "photographers", c.photo],
      ["wedding", "photographers/wedding", c.photo],
      ["prewedding", "photographers/pre-wedding", c.photo],
      ["haldi", "photographers/haldi", c.photo],
      ["maternity", "photographers/maternity", c.photo],
      ["baby", "photographers/baby", c.photo],
      ["video", "videographers", c.video],
      ["reels", "camreels", c.video],
    ];
    for (const [type, dir, data] of jobs) {
      if (!pl[type]) continue;
      const rel = `${dir}/${c.slug}.html`;
      const pageExists = exists(rel);
      if (!pageExists) {
        write(rel, renderPage(shell, type, c, data, near, hasPage[c.slug]));
        made += 1;
      } else {
        const before = read(path.join(SRC, rel));
        let html = before;
        if (type === "hub" && ED[c.slug]) { html = swapMeta(html, ED[c.slug]); html = injectInto(html, editorialBlock(c), "local-guide"); }
        if (type === "hub") { html = injectInto(html, founderLinksBlock(c.name), "founder-guides"); html = injectInto(html, rankLinksBlock(c), "rank-links"); }
        if (data && data.count > 0) html = injectAfterHero(html, cardsBlock(type, c, data));
        if (type === "hub" && c.state) html = injectInto(html, kwBlock(c, hasPage[c.slug], c.stateInfo), "kw-guide");
        if (["hub", "wedding", "video", "reels"].includes(type) && isMain(c.slug)) html = injectInto(html, cityPack(type, c), "city-pack");
        if (type === "hub" && deep.cities.includes(c.slug)) html = injectInto(html, deep.linksHtml(c.slug), "deep-links");
        if (type === "video") html = html.replace(/Top Videographers in/g, "Best Videographers in").replace(/Top videographers in/g, "Best videographers in");
        if (html !== before) {
          write(rel, html);
          injected += 1;
        }
      }
    }
  }

  // places from the keyword framework that have no verified people yet: a full page each, honest about it
  for (const c of extras) {
    c.stateInfo = stateInfo(c.state);
    write(`photographers/${c.slug}.html`, renderPage(shell, "hub", c, null, c.nearList, { hub: true }));
    made += 1;
  }
  // one page per state and union territory
  for (const st of LOC.states) {
    const c = { name: st.name, slug: st.slug, stateLevel: true, photo: null, video: null, children: stateChildren.get(st.name), stateInfo: stateInfo(st.name) };
    write(`photographers/state/${st.slug}.html`, renderPage(shell, "state", c, null, [], {}));
    made += 1;
  }
  made += writeLocationsIndex(shell, LOC, stateChildren, list.length);

  const mapHtml = mapBlock(list);
  for (const rel of ["index.html", "photographers.html"]) {
    const html = read(path.join(SRC, rel));
    const css = html.includes("cities.css") ? "" : '<link rel="stylesheet" href="/assets/css/cities.css?v=34">';
    let out = css ? html.replace("</head>", `${css}\n</head>`) : html;
    if (rel === "index.html") {
      const intro = out.indexOf('id="introduction"');
      const endIntro = intro > 0 ? out.indexOf("</section>", intro) : -1;
      if (endIntro > 0) {
        out = out.slice(0, endIntro + 10) + mapBlock(list, { h2: "All the cities our photographers are from" }) + out.slice(endIntro + 10);
        out = out.replace("</body>", '<script src="/assets/js/cities-map.js?v=2" defer></script></body>');
        write(rel, out);
        continue;
      }
    }
    const marker = '<section class="popular-searches"';
    const at = out.indexOf(marker);
    out = at > 0 ? out.slice(0, at) + mapHtml + out.slice(at) : out.replace("</main>", mapHtml + "</main>");
    out = out.replace("</body>", '<script src="/assets/js/cities-map.js?v=2" defer></script></body>');
    write(rel, out);
  }

  // /photographers-near-me
  {
    const title = "Photographers Near Me: Find Verified Ones";
    const desc = `Find photographers near you. Verified photographers and videographers from ${list.length} Indian towns are live on Book A Shoot. Tap your city to meet them.`;
    const faq = [
      ["How do I find a photographer near me?", "Tap Find photographers near me, or pick your town on the map. You land on that town's page. Then share your shoot and budget once and verified pros come to you."],
      ["Which cities are live?", `Verified professionals from ${list.length} towns are registered on Camartes and the map updates live as more join.`],
      ["Do I pay Book A Shoot?", "No platform fee, no commission and no GST from us. You pay the photographer directly after they accept."],
    ];
    const meta = {
      title: `${title} | Book A Shoot`, desc, path: "/photographers-near-me", og: "heroes/photographers.jpg",
      schema: { "@context": "https://schema.org", "@graph": [
        { "@type": "WebPage", "@id": `${HOST}/photographers-near-me#webpage`, url: `${HOST}/photographers-near-me`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" } },
        { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Photographers near me", "/photographers-near-me"]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
        { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      ] },
    };
    const hero = `<section class="ct-hero">${picture("heroes/photographers", "Photographers near me", true)}<div class="ct-wrap"><span class="ct-live"><i></i>Live in ${list.length} towns</span><br><span class="ct-hand">Psst, we are probably in your city</span>
<h1>Photographers <em>near me</em> in one tap</h1><p class="ct-hero__lede">Your city is probably on the map. Tap it and meet the verified photographers and videographers who work there. You tell us the shoot and your budget, and we handpick the best for you.</p>
<div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a><a class="ct-btn ct-btn--ghost" href="#cities">Open the map</a></div></div></section>`;
    const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], ["Photographers near me"]])}${promise({ name: "your city" })}${mapBlock(list, { h2: "Tap your city. Meet your photographers." })}${STEPS_STRIP}<section class="ct-sec"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Search your way</span><h2>Find photographers by what you need</h2></div><div class="ct-chips">${INTENTS.map((i) => `<a class="ct-chip" href="/${i.slug}">${esc(i.title.split(" | ")[0])}</a>`).join("")}</div></div></section>${noFeeBlock()}${faqBlock(faq)}${finalBlock("hub", { name: "your city" })}<div class="ct-sticky"><a class="ct-btn" href="${LOGIN}">Start booking ${arrow}</a></div></main>`;
    write("photographers-near-me.html", setMeta(shell.top, meta) + main + shell.bottom.replace("</body>", '<script src="/assets/js/cities-map.js?v=2" defer></script></body>'));
    made += 1;
  }

  made += writeIntentPages(shell, list);
  made += writeMapPage(shell, list);
  made += writeBestOnlinePage(shell, list);
  made += writeFounderPages(shell, list);
  made += writeAudiencePages(shell, list);
  made += require("./trust-pages.js")({ shell, write, setMeta, picture, esc, faqBlock, crumbs, HOST, LOGIN, arrow }).made;
  made += require("./wedding-stories.js")({ shell, write, setMeta, picture, esc, faqBlock, crumbs, HOST, LOGIN, arrow }).made;
  {
    // CamReels home and the four primary-city CamReels pages link to the keyword pages
    const camHome = path.join(OUT, "camreels.html");
    if (fs.existsSync(camHome)) write("camreels.html", injectInto(read(camHome), deep.keywordLinksHtml(), "reel-keywords"));
    for (const cs of deep.cities) {
      const f = path.join(OUT, "camreels", `${cs}.html`);
      const src = path.join(SRC, "camreels", `${cs}.html`);
      const file = fs.existsSync(f) ? f : fs.existsSync(src) ? src : null;
      if (file) write(`camreels/${cs}.html`, injectInto(read(file), deep.keywordLinksHtml(cs), "reel-keywords"));
    }
  }
  console.log(`generate-city-pages: ${list.length} towns, ${made} pages written, ${injected} existing pages given the handpicked block${haveCounts ? "" : " (professional counts not live yet)"}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
