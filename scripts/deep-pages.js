/* Deep local pages for the four primary cities (Hyderabad, Bengaluru, Vijayawada, Visakhapatnam):
   service pages, service + locality pages, locality hubs, near-me and wedding-length pages, CamReels audience pages,
   city guides and one "all services" hub per city. Called from generate-city-pages.js.
   Every page is built from per-city and per-locality facts (scripts/data/deep-*.js), so text differs page to page. */
const { CITY_SLUGS, PLACES, LOCALITIES } = require("./data/deep-places.js");
const { SERVICES, LOC_SERVICES, INTENTS } = require("./data/deep-services.js");
const { AUDIENCES } = require("./data/deep-reels.js");
const { KEYWORDS } = require("./data/deep-reel-keywords.js");
const FOUNDER_PAGES = require("./data/founder-pages.json");

module.exports = function writeDeepPages(ctx) {
  const { shell, list, write, setMeta, picture, esc, card, moreTile, STEPS_STRIP, noFeeBlock, crumbs, faqBlock, HOST, LOGIN, arrow, fitDesc, MC, andList, rot, exists } = ctx;
  const cityObj = (slug) => list.find((c) => c.slug === slug);
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const uc = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fill = (t, o) => t.replace(/\{(\w+)\}/g, (m, k) => (o[k] !== undefined ? o[k] : m));
  const usedTitles = new Set();
  const REEL_AUD_PAGE = { influencers: "influencers", vloggers: "vloggers", brands: "brand", restaurants: "restaurants-and-cafes", "real-estate": "real-estate", fitness: "fitness-trainers", fashion: "fashion-brands", product: "product", events: "events", weddings: "weddings" };
  const SERVICE_DIR = (key) => (SERVICES[key].craft === "video" ? "videographers" : "photographers");
  const svcPath = (key, city) => `/${SERVICE_DIR(key)}/${key}/${city}`;
  const locPath = (key, city, loc) => `/photographers/${key}/${city}/${loc}`;
  const hubPath = (city, loc) => `/photographers/near-me/${city}/${loc}`;
  const intentPath = (key, city) => `/photographers/${key}/${city}`;
  const audPath = (key, city) => `/camreels/${key}/${city}`;
  const PTAGS = { "candid-wedding": ["heritage", "garden"], "traditional-wedding": ["heritage", "garden"], "wedding-cinematography": ["sunset", "water", "heritage"], "drone-wedding": ["water", "sunrise", "heritage"], engagement: ["garden", "city"], sangeet: ["night", "city"], mehendi: ["garden"], reception: ["night", "city", "water"], "pre-wedding-outdoor": ["sunrise", "sunset", "heritage", "water", "garden"], "fashion-portfolio": ["city", "heritage", "night"] };

  const titleFor = (patterns, idx, vars, brand = true) => {
    const base = fill(patterns[idx % patterns.length], vars);
    let t = brand && `${base} | Book A Shoot`.length <= 60 ? `${base} | Book A Shoot` : base;
    let n = 0;
    while (usedTitles.has(t) && n < patterns.length) {
      n += 1;
      const b2 = fill(patterns[(idx + n) % patterns.length], vars);
      t = brand && `${b2} | Book A Shoot`.length <= 60 ? `${b2} | Book A Shoot` : b2;
    }
    usedTitles.add(t);
    return t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, "") : t;
  };
  const ogFor = (img) => {
    const og = `${img.replace(/^cities\//, "cities/")}.jpg`;
    return exists(`assets/img/${og}`) ? og : "heroes/photographers.jpg";
  };
  const stickers = () => ["Matched to your budget", "KYC-verified pros", "0% commission"].map((s) => `<span class="ct-sticker">${esc(s)}</span>`).join("") + '<a class="ct-sticker" href="https://camartes.com/" rel="noopener">Powered by Camartes</a>';
  const hero = ({ img, alt, live, hand, h1, lede, cta, anchor = "#why" }) =>
    `<section class="ct-hero">${picture(img, alt, true)}<div class="ct-wrap"><span class="ct-live"><i></i>${esc(live)}</span><br><span class="ct-hand">${esc(hand)}</span>
<h1>${h1}</h1><p class="ct-hero__lede">${esc(lede)}</p><div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="${LOGIN}">${esc(cta)} ${arrow}</a><a class="ct-btn ct-btn--ghost" href="${anchor}">Read the guide</a></div><div class="ct-stickers">${stickers()}</div></div></section>`;
  const emCity = (text, city) => esc(text).replace(esc(city), `<em>${esc(city)}</em>`);
  const cards = (c, craft, rotBy, label) => {
    const data = craft === "video" ? c.video : c.photo;
    const count = data ? data.count : 0;
    const lines = rot(data ? data.taglines || [] : [], rotBy);
    let out = "";
    const shown = count > 0 ? Math.min(count, 5) : 3;
    for (let i = 0; i < shown; i += 1) out += card(craft, c.name, lines[i]);
    out += moreTile(`verified ${esc(label)} in and around ${esc(c.name)}`);
    return `<section class="ct-sec ct-sec--white ct-sec--tight" id="handpicked" aria-labelledby="hp-h"><div class="ct-wrap">
<div class="ct-head"><span class="ct-hand">A few of the pros in ${esc(c.name)}</span><h2 id="hp-h">Meet your <span class="ct-squiggle">${esc(c.name)} photographers</span></h2><p>Your request goes to verified, admin-approved professionals on <a href="https://camartes.com/" rel="noopener">Camartes</a>. Up to six who fit your budget accept, and you choose.</p></div>
<div class="ct-cards">${out}</div></div></section>`;
  };
  const final = (label, city, cta) => `<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>Book the best ${esc(label)} in ${esc(city)}, within your budget.</h2><p>Takes about two minutes. Share your requirements and budget, and verified professionals come to you.</p><a class="ct-btn ct-btn--big" href="${LOGIN}">${esc(cta)} ${arrow}</a></div></section>`;
  const chips = (arr) => `<div class="ct-chips">${arr.map(([h, t]) => `<a class="ct-chip" href="${h}">${esc(t)}</a>`).join("")}</div>`;
  const linkSection = (hand, h2, arr) => `<section class="ct-sec ct-sec--white" aria-labelledby="lk-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">${esc(hand)}</span><h2 id="lk-h">${esc(h2)}</h2></div>${chips(arr)}</div></section>`;
  const baseFaq = (cityName, label) => [
    [`Does Book A Shoot charge a commission on ${label} in ${cityName}?`, "No. Book A Shoot takes zero commission, no platform fee and no GST. You pay your photographer directly after they accept."],
    [`Can I choose a locality or another city in ${cityName}?`, `Yes. Choose your event city, a specific locality, or ask for a team that travels in from another city. Photographers see your choice before they accept.`],
  ];
  const schema = ({ pathName, title, desc, crumbItems, faq, serviceName, serviceType, area }) => ({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": `${HOST}${pathName}#webpage`, url: `${HOST}${pathName}`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, about: { "@id": `${HOST}${pathName}#service` } },
      { "@type": "Service", "@id": `${HOST}${pathName}#service`, name: serviceName, serviceType, provider: { "@id": "https://bookashoot.online/#organization" }, areaServed: area, description: desc },
      { "@type": "BreadcrumbList", itemListElement: crumbItems.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  });
  const cityArea = (c, M) => ({ "@type": "City", name: c.name, containedInPlace: { "@type": "State", name: M.state || "India" } });
  const STATE = { hyderabad: "Telangana", bengaluru: "Karnataka", vijayawada: "Andhra Pradesh", visakhapatnam: "Andhra Pradesh" };
  const body = (inner) => `<section class="ct-sec" id="why"><div class="ct-wrap ct-guide">${inner}</div></section>`;
  const answer = (txt) => `<div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(txt)}</p></div>`;
  const out = (rel, meta, main) => {
    write(rel, setMeta(shell.top, meta) + main + shell.bottom);
    return 1;
  };
  // The founder's guide for candid wedding photography lives on as a support page; its story is shown here, where people land.
  const founderNote = (key, c) => {
    if (key !== "candid-wedding") return "";
    const f = FOUNDER_PAGES.find((x) => x.path === `/photographers/${c.slug}/candid-wedding-photography`);
    if (!f) return "";
    return `<h2>A note from the founder</h2><blockquote class="ct-founder"><p>${esc(f.story)}</p><footer>&mdash; G Sai Amarnath, Founder &amp; CEO, Camartes Photography Ecosystem and Book A Shoot. <a href="${f.path}">Read the full founder&rsquo;s guide</a></footer></blockquote>`;
  };
  let made = 0;

  /* ---------- 1. service pages in each city ---------- */
  CITY_SLUGS.forEach((cs, ci) => {
    const c = cityObj(cs);
    if (!c) return;
    const M = MC[cs];
    const PL = PLACES[cs];
    const LOC = LOCALITIES[cs];
    Object.entries(SERVICES).forEach(([key, S], si) => {
      const pathName = svcPath(key, cs);
      const title = titleFor(S.titles, ci, { c: c.name });
      const pattern = fill(S.titles[ci % S.titles.length], { c: c.name });
      const tags = PTAGS[key];
      const places = tags ? PL.filter((p) => p.t.some((t) => tags.includes(t))).slice(0, 4) : [];
      const img = S.img === "city" ? `cities/${cs}-2` : S.img;
      const desc = fitDesc(`${S.name} in ${c.name}: ${lc(S.what.split(". ")[0])}. Share your budget once and verified ${S.label} reply. Zero commission.`);
      const seasonSentence = M.season.split(". ")[0];
      const faq = [
        ...S.faq.map(([q, a]) => [q.replace(/\bwedding\b/, (m) => m), a]),
        [`Which places in ${c.name} suit ${lc(S.name)}?`, places.length ? `${andList(places.map((p) => p.n))} are popular choices. ${places[0].tip}` : `Most ${lc(S.name)} sessions in ${c.name} happen at ${andList(M.venues.slice(0, 2))}, or at your home or location. Tell us the place in the request.`],
        [`What is the best season for ${lc(S.name)} in ${c.name}?`, `${M.season} Photographers advise on the best hours once you share your date.`],
        ...baseFaq(c.name, S.label),
      ];
      const meta = { title, desc, path: pathName, og: ogFor(img), schema: schema({ pathName, title, desc, faq, serviceName: `${uc(S.label)} in ${c.name}`, serviceType: S.name, area: cityArea(c, { state: STATE[cs] }), crumbItems: [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [S.name, pathName]] }) };
      const locChips = LOC.map((l) => [`/photographers/near-me/${cs}/${l.s}`, `${S.name.replace(/ (Photography|Shoot|Photoshoot)$/, "")} in ${l.n}`]);
      const locKey = key === "pre-wedding-outdoor" ? "pre-wedding" : key === "newborn" ? "baby" : key;
      const hasLoc = Boolean(LOC_SERVICES[locKey]);
      const spotsBlock = places.length
        ? `<h2>Good places in ${esc(c.name)} for ${esc(lc(S.name))}</h2><div class="ct-grid2">${places.map((p) => `<div class="ct-tile"><h3>${esc(p.n)}</h3><p>${esc(p.w)} ${esc(p.tip)}</p></div>`).join("")}</div>`
        : `<h2>Where ${esc(lc(S.name))} happens in ${esc(c.name)}</h2><p>${esc(`Most requests here are at ${andList(M.venues)}, or at your own home, office or chosen location. Name the place in your request so photographers who know the access and light there can accept.`)}</p>`;
      const sameOthers = CITY_SLUGS.filter((x) => x !== cs).map((x) => [svcPath(key, x), `${S.name} in ${cityObj(x) ? cityObj(x).name : x}`]);
      const otherSvc = Object.entries(SERVICES).filter(([k]) => k !== key).map(([k, s]) => [svcPath(k, cs), `${s.name} in ${c.name}`]);
      const html = `<main id="main" class="ct">${hero({ img, alt: `${S.name} in ${c.name}`, live: `Book online in ${c.name}`, hand: S.hands[ci % S.hands.length], h1: emCity(pattern, c.name), lede: S.angle[cs], cta: `Find my ${S.one}` })}${cards(c, S.craft, si, S.label)}${STEPS_STRIP}${crumbs([["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [S.name]])}
${body(`${answer(`To book ${S.label} in ${c.name}, share your event, date, locality and budget once. Verified ${S.label} who fit your budget accept, up to six respond, and you compare before you confirm. Book the best ${S.label} in ${c.name}, within your budget, with zero commission.`)}
${founderNote(key, c)}<h2>${esc(S.name)} in ${esc(c.name)}: what to expect</h2><p>${esc(S.what)}</p><p>${esc(M.style)}</p><p>${esc(`Typical requests in ${c.name} are in ${M.lang}, and you can name the language you want your ${S.one} to speak. ${seasonSentence}.`)}</p>
<h2>What your ${esc(S.one)} will shoot</h2><ul class="ct-list">${S.shots.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
${spotsBlock}
<h2>How booking works, step by step</h2><ol class="ct-tl">${S.steps.map(([h, p]) => `<li><b>${esc(h)}.</b> ${esc(p)}</li>`).join("")}</ol>
<h2>Tips from ${esc(c.name)} shoots</h2><ul class="ct-list">${S.tips.map((x) => `<li>${esc(x)}</li>`).join("")}<li>${esc(`Use ${M.venues[0]} as a reference when you describe your venue. Photographers who know that kind of place plan light and timing faster.`)}</li></ul>
<h2>Related ${esc(c.name)} services</h2><ul class="ct-list">${S.also.map((a) => `<li><a href="${svcPath(a, cs)}">${esc(SERVICES[a].name)} in ${esc(c.name)}</a></li>`).join("")}</ul>`)}
${hasLoc ? linkSection(`${S.name} by area`, `${S.name} across ${c.name}`, LOC.map((l) => [locPath(locKey, cs, l.s), `${l.n}`])) : ""}
${linkSection(`More in ${c.name}`, `Every ${c.name} service`, otherSvc)}
${linkSection("Same service, other cities", `${S.name} in other cities`, sameOthers)}
${noFeeBlock()}${faqBlock(faq)}${final(S.label, c.name, `Start booking: find my ${S.one}`)}</main>`;
      made += out(`${SERVICE_DIR(key)}/${key}/${cs}.html`, meta, html);
    });
  });

  /* ---------- 2. service + locality pages and locality hubs ---------- */
  const locServices = Object.entries(LOC_SERVICES);
  CITY_SLUGS.forEach((cs, ci) => {
    const c = cityObj(cs);
    if (!c) return;
    const M = MC[cs];
    LOCALITIES[cs].forEach((l, li) => {
      // locality hub
      {
        const pathName = hubPath(cs, l.s);
        const title = titleFor(["Photographers in {l}, {c}", "{l} Photographers Near Me, {c}", "Best Photographers Near {l}, {c}"], li, { c: c.name, l: l.n });
        const desc = fitDesc(`Photographers near ${l.n}, ${c.name}: ${locServices.map(([, s]) => s.label).slice(0, 4).join(", ")} and more. Share your budget once. Zero commission.`);
        const faq = [
          [`How do I find a photographer near ${l.n}?`, `Choose ${l.n} as your area in the request. Verified photographers who cover ${l.n}, or can travel to it, accept, and you compare up to six.`],
          [`What is ${l.n} like for a photo shoot?`, `${l.v} ${l.acc} Popular nearby spots include ${andList(l.sp)}.`],
          ...baseFaq(l.n, "photographers"),
        ];
        const meta = { title, desc, path: pathName, og: ogFor(`cities/${cs}-1`), schema: schema({ pathName, title, desc, faq, serviceName: `Photographers near ${l.n}, ${c.name}`, serviceType: "Photographer booking", area: { "@type": "Place", name: `${l.n}, ${c.name}` }, crumbItems: [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [l.n, pathName]] }) };
        const svcChips = locServices.map(([k, s]) => [locPath(k, cs, l.s), `${s.name} in ${l.n}`]);
        const sib = LOCALITIES[cs].filter((x) => x.s !== l.s).map((x) => [hubPath(cs, x.s), `Photographers in ${x.n}`]);
        const html = `<main id="main" class="ct">${hero({ img: `cities/${cs}-1`, alt: `${l.n}, ${c.name}`, live: `Book online near ${l.n}`, hand: `Photographers near ${l.n}`, h1: `Photographers in <em>${esc(l.n)}</em>, ${esc(c.name)}`, lede: `${l.v} ${l.acc} Tell us your shoot and budget, and verified photographers who cover ${l.n} accept.`, cta: `Find my ${l.n} photographer` })}${cards(c, "photo", li, "photographers")}${STEPS_STRIP}${crumbs([["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [l.n]])}
${body(`${answer(`To find a photographer near ${l.n}, ${c.name}, choose ${l.n} as your area, share your shoot and budget, and up to six verified photographers who cover it accept. Book the best photographers near ${l.n} within your budget.`)}
<h2>About ${esc(l.n)}</h2><p>${esc(`${l.v} ${l.acc}`)}</p><h2>Shoot spots and venues near ${esc(l.n)}</h2><ul class="ct-list">${l.sp.map((x) => `<li>${esc(x)}</li>`).join("")}<li>${esc(`Venues: ${l.vn}`)}</li></ul>
<p>${esc(`${M.style} ${M.season.split(". ")[0]}.`)}</p>`)}
${linkSection(`Shoots in ${l.n}`, `Photography services near ${l.n}`, svcChips)}${linkSection(`More of ${c.name}`, `Other ${c.name} localities`, sib)}
${noFeeBlock()}${faqBlock(faq)}${final("photographers", l.n, `Find my ${l.n} photographer`)}</main>`;
        made += out(`photographers/near-me/${cs}/${l.s}.html`, meta, html);
      }
      locServices.forEach(([key, LS], k) => {
        const pathName = locPath(key, cs, l.s);
        const title = titleFor(LS.titles, li + k, { c: c.name, l: l.n });
        const imgs = LS.img;
        const img = imgs[(li + ci) % imgs.length];
        const base = (li * 5 + k * 3 + ci) % 3;
        const tip3 = [`Visit ${l.sp[0]} at the planned hour before the day to check light and crowd.`, `Confirm access and parking around ${l.vn.split(" and ")[0]}.`, `${l.acc} Plan travel time accordingly.`][base];
        const desc = fitDesc(`${LS.name} in ${l.n}, ${c.name}: ${LS.does}. Share your budget once and verified ${LS.label} reply. Zero commission.`);
        const faq = [
          [fill(LS.faq[0], { l: l.n }), fill(LS.faq[1], { l: l.n })],
          [`Which places near ${l.n} suit ${lc(LS.name)}?`, `${andList(l.sp)} are common choices. Your photographer also helps you pick a spot by season and light.`],
          [`How early should I book ${LS.label} for ${l.n}?`, `As early as your date is fixed. ${M.season.split(". ")[0]}, so peak weeks fill first.`],
          ...baseFaq(l.n, LS.label),
        ];
        const meta = { title, desc, path: pathName, og: ogFor(img), schema: schema({ pathName, title, desc, faq, serviceName: `${uc(LS.label)} in ${l.n}, ${c.name}`, serviceType: LS.name, area: { "@type": "Place", name: `${l.n}, ${c.name}` }, crumbItems: [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [l.n, hubPath(cs, l.s)], [LS.name, pathName]] }) };
        const sibSvc = locServices.filter(([x]) => x !== key).map(([x, s]) => [locPath(x, cs, l.s), `${s.name} in ${l.n}`]);
        const sibLoc = LOCALITIES[cs].filter((x) => x.s !== l.s).map((x) => [locPath(key, cs, x.s), `${LS.name} in ${x.n}`]);
        const html = `<main id="main" class="ct">${hero({ img, alt: `${LS.name} in ${l.n}, ${c.name}`, live: `Book online near ${l.n}`, hand: `${LS.name} near ${l.n}`, h1: `${esc(LS.name)} in <em>${esc(l.n)}</em>, ${esc(c.name)}`, lede: `${l.v} Book ${LS.label} for ${LS.does.split(",")[0]} near ${l.n}.`, cta: `Find my ${l.n} photographer` })}${cards(c, "photo", li + k, LS.label)}${STEPS_STRIP}${crumbs([["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [l.n, hubPath(cs, l.s)], [LS.name]])}
${body(`${answer(`To book ${LS.label} near ${l.n}, ${c.name}, choose ${l.n} as your area, share your date and budget, and up to six verified ${LS.label} accept. Book the best ${LS.label} near ${l.n} within your budget, with zero commission.`)}
<h2>${esc(LS.name)} near ${esc(l.n)}</h2><p>${esc(`In ${l.n}, this usually means ${LS.does}.`)} ${esc(l.v)}</p><p>${esc(`Around ${l.n}, shoots tend to use ${andList(l.sp)}. Events and gatherings are held at ${l.vn}. ${l.acc}`)}</p>
<h2>Tips for ${esc(l.n)}</h2><ul class="ct-list">${LS.tips.map((x) => `<li>${esc(x)}</li>`).join("")}<li>${esc(tip3)}</li></ul>
<p>${esc(`${M.style} ${M.season}`)}</p>
<h2>More near ${esc(l.n)}</h2><ul class="ct-list"><li><a href="${hubPath(cs, l.s)}">All photographers near ${esc(l.n)}</a></li><li><a href="${svcPath(key === "pre-wedding" ? "pre-wedding-outdoor" : key === "candid-wedding" ? "candid-wedding" : key === "studio" ? "studio" : "newborn", cs)}">${esc(LS.name)} across ${esc(c.name)}</a></li></ul>`)}
${linkSection(`More near ${l.n}`, `Other shoots near ${l.n}`, sibSvc)}${linkSection(`${LS.name} elsewhere`, `${LS.name} in other ${c.name} localities`, sibLoc)}
${noFeeBlock()}${faqBlock(faq)}${final(LS.label, l.n, `Start booking: find my ${l.n} photographer`)}</main>`;
        made += out(`photographers/${key}/${cs}/${l.s}.html`, meta, html);
      });
    });
  });

  /* ---------- 3. near-me and wedding-length intent pages ---------- */
  CITY_SLUGS.forEach((cs, ci) => {
    const c = cityObj(cs);
    if (!c) return;
    const M = MC[cs];
    const LOC = LOCALITIES[cs];
    Object.entries(INTENTS).forEach(([key, I], ii) => {
      const pathName = intentPath(key, cs);
      const title = titleFor(I.titles, ci, { c: c.name });
      const pattern = fill(I.titles[ci % I.titles.length], { c: c.name });
      const answerTxt = fill(I.answer, { c: c.name });
      const desc = fitDesc(`${I.name} in ${c.name}: ${lc(answerTxt.split(". ")[0])}. Zero commission, no platform fee.`);
      const isDays = /day-wedding$/.test(key);
      const cust = M.customs;
      const days = key === "one-day-wedding" ? [["Wedding day", cust]] : key === "two-day-wedding" ? [["Day one", cust.slice(0, 2)], ["Day two", cust.slice(2)]] : key === "three-day-wedding" ? [["Day one", cust.slice(0, 1)], ["Day two", cust.slice(1, 2)], ["Day three", cust.slice(2)]] : null;
      const faq = [...I.faq.map(([q, a]) => [fill(q, { c: c.name }), fill(a, { c: c.name })]), [`Which ${c.name} areas can photographers cover?`, `${andList(LOC.map((l) => l.n).slice(0, 6))} and many more areas. Choose yours in the request.`], ...baseFaq(c.name, I.label)];
      const meta = { title, desc, path: pathName, og: ogFor(`cities/${cs}-1`), schema: schema({ pathName, title, desc, faq, serviceName: `${I.name} in ${c.name}`, serviceType: I.name, area: cityArea(c, { state: STATE[cs] }), crumbItems: [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [I.name, pathName]] }) };
      const dayBlock = days ? `<h2>How a ${esc(key.split("-")[0])}-day ${esc(c.name)} wedding is usually covered</h2><ol class="ct-tl">${days.map(([d, items]) => `<li><b>${esc(d)}.</b> ${esc(andList(items.map((x) => x.replace(/^./, (m) => m.toLowerCase()))))}.</li>`).join("")}</ol>` : "";
      const html = `<main id="main" class="ct">${hero({ img: `cities/${cs}-${(ii % 2) + 1}`, alt: `${I.name} in ${c.name}`, live: `Book online in ${c.name}`, hand: I.name, h1: emCity(pattern, c.name), lede: `${answerTxt}`, cta: `Find my photographer in ${c.name}` })}${cards(c, "photo", ii, I.label)}${STEPS_STRIP}${crumbs([["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], [I.name]])}
${body(`${answer(`${answerTxt} Book the best photographers in ${c.name}, within your budget.`)}
<h2>${esc(I.name)} in ${esc(c.name)}: what to do</h2><ul class="ct-list">${I.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
${dayBlock}
<h2>Good to know about ${esc(c.name)}</h2><p>${esc(M.style)}</p><p>${esc(`Popular venues include ${andList(M.venues)}. ${M.season}`)}</p>
<h2>Areas you can pick in ${esc(c.name)}</h2>${chips(LOC.map((l) => [hubPath(cs, l.s), `Photographers in ${l.n}`]))}`)}
${linkSection(`Other ways to book in ${c.name}`, `More ${c.name} booking pages`, Object.entries(INTENTS).filter(([k]) => k !== key).map(([k, x]) => [intentPath(k, cs), `${x.name} in ${c.name}`]))}
${linkSection("Same page, other cities", `${I.name} in other cities`, CITY_SLUGS.filter((x) => x !== cs).map((x) => [intentPath(key, x), `${I.name} in ${cityObj(x) ? cityObj(x).name : x}`]))}
${noFeeBlock()}${faqBlock(faq)}${final(I.label, c.name, `Start booking in ${c.name}`)}</main>`;
      made += out(`photographers/${key}/${cs}.html`, meta, html);
    });
  });

  /* ---------- 4. CamReels audience pages ---------- */
  CITY_SLUGS.forEach((cs, ci) => {
    const c = cityObj(cs);
    if (!c) return;
    const M = MC[cs];
    const PL = PLACES[cs];
    Object.entries(AUDIENCES).forEach(([key, A], ai) => {
      const pathName = audPath(key, cs);
      const titles = [`Reels for ${A.label} in {c}`, `{c} Reel Videographers for ${A.label}`, `Book Reels for ${A.label} in {c}`, `${A.label} Reels in {c}`];
      const title = titleFor(titles, ci, { c: c.name });
      const pattern = fill(titles[ci % titles.length], { c: c.name });
      const reelIdeas = rot(M.reels, ai).slice(0, 3);
      const desc = fitDesc(`Reels for ${A.label.toLowerCase()} in ${c.name}: ${lc(A.p.split(". ")[0])}. CamReels start from ₹4,000.`);
      const faq = [...A.faq, [`Which ${c.name} places work for ${A.label.toLowerCase()} reels?`, `${andList(rot(PL, ai).slice(0, 3).map((p) => p.n))} are popular. Your videographer plans the shots, light and timing with you.`], ["Does Book A Shoot charge a commission?", "No. Zero commission, no platform fee and no GST from Book A Shoot. You pay your videographer directly."], [`Can I book reels in ${c.name} if I live elsewhere?`, "Yes. Choose the shoot city in your request, or ask for a team that travels in."]];
      const meta = { title, desc, path: pathName, og: "heroes/camreels.jpg", schema: schema({ pathName, title, desc, faq, serviceName: `Reels for ${A.label} in ${c.name}`, serviceType: "Reel videography", area: cityArea(c, { state: STATE[cs] }), crumbItems: [["Home", "/"], ["CamReels", "/camreels"], [c.name, `/camreels/${cs}`], [A.label, pathName]] }) };
      const html = `<main id="main" class="ct">${hero({ img: A.img, alt: `Reel videographer shooting for ${A.label.toLowerCase()} in ${c.name}`, live: `CamReels in ${c.name}`, hand: A.hand, h1: emCity(pattern, c.name), lede: A.angle[cs], cta: "Start my reel request" })}${cards(c, "video", ai, "reel videographers")}${STEPS_STRIP}${crumbs([["Home", "/"], ["CamReels", "/camreels"], [c.name, `/camreels/${cs}`], [A.label]])}
${body(`${answer(`To book reels for ${A.label.toLowerCase()} in ${c.name}, share your idea, the number of reels and your budget. Verified reel videographers who fit it accept, and you choose one. Every CamReels shoot uses a DSLR with a gimbal, never only a phone.`)}
<h2>Reels for ${esc(A.label.toLowerCase())}, done properly</h2><p>${esc(A.p)}</p><p>${esc(`${c.name} runs on ${M.industry}, and local audiences respond to scenes they recognise. A videographer who shoots here knows which spots are crowded, which are quiet and when the light is best.`)}</p>
<h2>What your reel photographers can shoot</h2><ul class="ct-list">${A.gets.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>
<h2>Reel ideas that suit ${esc(c.name)}</h2><div class="ct-grid2">${reelIdeas.map((r) => `<div class="ct-tile"><h3>${esc(uc(r))}</h3><p>${esc(`Shot on location in ${c.name} for ${A.label.toLowerCase()}, edited with a hook and a beat.`)}</p></div>`).join("")}</div>
<h2>Places in ${esc(c.name)} that film well</h2><ul class="ct-list">${rot(PL, ai).slice(0, 4).map((p) => `<li><b>${esc(p.n)}.</b> ${esc(p.w)} ${esc(p.tip)}</li>`).join("")}</ul>
<p>${esc(`CamReels start from ₹4,000. Tell us what you are promoting in ${c.name}, and a verified videographer plans the shots.`)}</p>`)}
${linkSection(`More CamReels in ${c.name}`, `Reels for every audience in ${c.name}`, Object.entries(AUDIENCES).filter(([k]) => k !== key).map(([k, x]) => [audPath(k, cs), `Reels for ${x.label} in ${c.name}`]).concat([[`/camreels/${cs}`, `CamReels in ${c.name}`], [`/camreels/${REEL_AUD_PAGE[key]}`, `Reels for ${A.label} across India`]]))}
${linkSection("Same audience, other cities", `Reels for ${A.label} in other cities`, CITY_SLUGS.filter((x) => x !== cs).map((x) => [audPath(key, x), `Reels for ${A.label} in ${cityObj(x) ? cityObj(x).name : x}`]))}
${noFeeBlock()}${faqBlock(faq)}${final("reel videographers", c.name, "Start my reel request")}</main>`;
      made += out(`camreels/${key}/${cs}.html`, meta, html);
    });
  });

  /* ---------- 5. city guides ---------- */
  const guideList = {};
  CITY_SLUGS.forEach((cs, ci) => {
    const c = cityObj(cs);
    if (!c) return;
    const M = MC[cs];
    const PL = PLACES[cs];
    const LOC = LOCALITIES[cs];
    const G = [];
    G.push({
      slug: `pre-wedding-shoot-locations-in-${cs}`, title: [`Best Pre-Wedding Shoot Locations in ${c.name}`, `${c.name} Pre-Wedding Locations: ${PL.length} Great Spots`, `Pre-Wedding Shoot Locations in ${c.name}`, `Where to Shoot Pre-Wedding in ${c.name}`][ci],
      intro: `A pre-wedding shoot is mostly about place and light. ${M.style} These are the places ${c.name} photographers suggest most, with what makes each one work and the tip that saves your day.`,
      sections: PL.map((p) => [p.n, `${p.w} ${p.tip} Best for: ${p.t.join(", ")} frames.`]),
      tail: [`Choosing between them`, `${M.season} Pick one main location and one backup, and start early. Share your outfit plan so your photographer can match colours to the place.`],
      faq: [[`Which is the best pre-wedding location in ${c.name}?`, `It depends on your style. ${PL[0].n} suits ${PL[0].t[0]} looks, while ${PL[3].n} suits ${PL[3].t[0]} looks.`], [`Do I need permission to shoot at these places in ${c.name}?`, "Some heritage and managed sites have shoot rules. Your photographer checks permissions before the day."]],
    });
    G.push({
      slug: `wedding-venues-and-photography-in-${cs}`, title: [`${c.name} Wedding Venues and Photography Guide`, `Wedding Venues in ${c.name}: Photography Guide`, `Wedding Venues and Photographers in ${c.name}`, `${c.name} Wedding Venues: A Photographer's Guide`][ci],
      intro: `Your venue decides your light, your stage and your timeline. In ${c.name}, couples usually choose between ${andList(M.venues)}. Here is how each shapes your photography.`,
      sections: M.venues.map((v, i) => [uc(v), `${v.charAt(0).toUpperCase() + v.slice(1)} suits ${["large guest lists and long stage programmes", "outdoor portraits and a relaxed pace", "a heritage feel and classic portraits"][i % 3]}. Ask your photographer to visit before the day to plan angles, power points and the best hour for couple portraits.`]).concat(LOC.slice(0, 3).map((l) => [`Around ${l.n}`, `${l.v} Events here are held at ${l.vn}. ${l.acc}`])),
      tail: [`Customs your photographer should know`, `${andList(M.customs)}. Share the order of rituals with your photographer so nothing is missed.`],
      faq: [[`How early should I visit a wedding venue in ${c.name} with my photographer?`, "A week or two before the wedding is ideal, at the same time of day as your ceremony."], [`Which wedding season is best in ${c.name}?`, M.season]],
    });
    G.push({
      slug: `best-time-for-a-photoshoot-in-${cs}`, title: [`Best Time for a Photoshoot in ${c.name}`, `When to Book a Photoshoot in ${c.name}`, `Best Season and Hours for Photoshoots, ${c.name}`, `Best Time to Shoot in ${c.name}: Season and Light`][ci],
      intro: `Season and light change what a photoshoot in ${c.name} looks like. ${M.season}`,
      sections: [[`Golden hour and sunrise`, `Places that glow early include ${andList(PL.filter((p) => p.t.includes("sunrise")).map((p) => p.n))}. Early starts also mean fewer crowds.`], [`Sunset and blue hour`, `For warm evening light, try ${andList(PL.filter((p) => p.t.includes("sunset") || p.t.includes("night")).map((p) => p.n))}.`], [`Indoor and studio options`, `When weather or schedule rules out outdoors, a studio or a venue interior keeps the shoot on time. Ask your photographer about backup plans.`], [`Weddings and peak weeks`, `Peak wedding weeks fill first. Book as soon as your date is fixed, especially for ${andList(M.customs.slice(0, 2).map(lc))}.`]],
      tail: [`How to pick your date`, `Choose a weekday morning for quiet frames, and share two or three date options in your request so more photographers can accept.`],
      faq: [[`What is the best month for a photoshoot in ${c.name}?`, M.season], [`Can I shoot in the rain in ${c.name}?`, "Some photographers enjoy rain shots with umbrellas and planned covers. Share your idea and a backup date."]],
    });
    G.push({
      slug: `first-time-client-guide-to-booking-a-photographer-in-${cs}`, title: [`Booking a Photographer in ${c.name}: First-Timer Guide`, `First-Time Guide: Hire a Photographer in ${c.name}`, `How to Book a Photographer in ${c.name}`, `${c.name} Photographer Booking Checklist`][ci],
      intro: `If you have never hired a photographer in ${c.name}, the process can feel unclear. This checklist covers what to decide, what to ask and how Book A Shoot makes the matching easy.`,
      sections: [[`1. Decide your shoot`, `Write the event, date, locality and the style you like. ${M.style}`], [`2. Set your budget`, `Pick a tier or your own amount. Only photographers who fit it respond, so there is no bargaining.`], [`3. Say your locality`, `Choose your area, such as ${andList(LOC.slice(0, 3).map((l) => l.n))}, or ask for a team that travels in.`], [`4. Compare the best six`, `Up to six verified photographers accept. Compare their style, availability and deliverables, then confirm one.`], [`5. Plan the day`, `Share the schedule and key family groups. Agree delivery timing and the number of edited photos in writing.`], [`6. Pay your photographer directly`, `Book A Shoot takes zero commission and no platform fee. Your full budget goes to the photographer.`]],
      tail: [`Languages and customs`, `Most requests in ${c.name} are in ${M.lang}. Say which language your photographer should speak, and share any customs, such as ${lc(M.customs[0])}.`],
      faq: [[`How do I book a photographer in ${c.name}?`, "Share your shoot, date, area and budget. Verified photographers accept, and you compare up to six."], [`Is it safe to book online in ${c.name}?`, "Every professional on Camartes is KYC-verified and admin-approved. Your number goes only to photographers who accept."]],
    });
    if (cs === "vijayawada" || cs === "visakhapatnam") {
      G.push({
        slug: `best-photographers-in-${cs}-how-to-choose`, title: [`Best Photographers in ${c.name}: How to Choose`, `${c.name} Photographers: How to Pick the Best`][ci === 2 ? 0 : 1],
        intro: `Choosing the best photographer in ${c.name} is easier when you know what to check. ${M.style}`,
        sections: [[`Match style to your event`, `Look for work from events like yours: ${andList(M.customs.slice(0, 3).map(lc))}.`], [`Check local knowledge`, `A photographer who knows ${andList(M.venues.slice(0, 2))} plans light, access and timing faster.`], [`Ask about coverage and delivery`, `Confirm hours, team size, number of edited photos and the delivery date in writing.`], [`Look beyond price`, `The lowest price can leave out editing or a second photographer. Compare what is included, not only the amount.`], [`Verify the person`, `On Book A Shoot, every professional is KYC-verified and admin-approved before they see your request.`]],
        tail: [`Where to shoot in ${c.name}`, `${andList(PL.slice(0, 4).map((p) => p.n))} are popular for portraits.`],
        faq: [[`Who are the best photographers in ${c.name}?`, "Names stay private until a photographer accepts your request, so you compare real replies instead of ads. Up to six verified photographers can accept."], [`How do I avoid scams when hiring in ${c.name}?`, "Book through verified professionals, confirm deliverables in writing and avoid paying in full before the shoot."]],
      });
    }
    guideList[cs] = G.map((g) => [`/guides/${g.slug}`, g.title]);
    G.forEach((g, gi) => {
      const pathName = `/guides/${g.slug}`;
      const title = g.title.length > 60 ? g.title.slice(0, 60).replace(/\s+\S*$/, "") : g.title;
      const desc = fitDesc(`${g.intro.split(". ")[0]}. A ${c.name} guide with local places, timings and tips. Book verified photographers within your budget.`);
      const faq = [...g.faq, ...baseFaq(c.name, "photographers").slice(0, 1)];
      const meta = { title, desc, path: pathName, og: ogFor(`cities/${cs}-${(gi % 2) + 1}`), schema: { "@context": "https://schema.org", "@graph": [
        { "@type": "Article", "@id": `${HOST}${pathName}#article`, headline: title, description: desc, inLanguage: "en-IN", url: `${HOST}${pathName}`, mainEntityOfPage: `${HOST}${pathName}`, author: { "@type": "Person", name: "G Sai Amarnath", jobTitle: "Founder & CEO, Camartes Photography Ecosystem and Book A Shoot" }, publisher: { "@id": "https://bookashoot.online/#organization" }, about: { "@type": "City", name: c.name } },
        { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Guides", "/guides"], [title, pathName]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
        { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      ] } };
      const html = `<main id="main" class="ct">${hero({ img: `cities/${cs}-${(gi % 2) + 1}`, alt: `${c.name} guide`, live: `Guide for ${c.name}`, hand: `By G Sai Amarnath, Founder & CEO`, h1: emCity(title, c.name), lede: g.intro, cta: `Find my ${c.name} photographer` })}${STEPS_STRIP}${crumbs([["Home", "/"], ["Guides", "/guides"], [title]])}
${body(`${answer(`${g.intro.split(". ").slice(0, 1).join(". ")}. Book the best photographers in ${c.name}, within your budget.`)}${g.sections.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join("")}<h2>${esc(g.tail[0])}</h2><p>${esc(g.tail[1])}</p>`)}
${linkSection(`More for ${c.name}`, `Book in ${c.name}`, [[`/photographers/${cs}`, `Best photographers in ${c.name}`], [`/photographers/services/${cs}`, `Every ${c.name} service`], [`/photographers/near-me/${cs}`, `Photographers near me in ${c.name}`], [`/camreels/${cs}`, `CamReels in ${c.name}`], ...G.filter((x) => x.slug !== g.slug).map((x) => [`/guides/${x.slug}`, x.title])])}
${noFeeBlock()}${faqBlock(faq)}${final("photographers", c.name, `Find my ${c.name} photographer`)}</main>`;
      made += out(`guides/${g.slug}.html`, meta, html);
    });
  });

  /* ---------- 6. one hub per city that links every page ---------- */
  CITY_SLUGS.forEach((cs, ci) => {
    const c = cityObj(cs);
    if (!c) return;
    const M = MC[cs];
    const LOC = LOCALITIES[cs];
    const pathName = `/photographers/services/${cs}`;
    const title = titleFor(["Every Photography Service in {c}", "All Photographer Services in {c}", "{c} Photography Services: Full List", "Photography Services in {c}, All in One Place"], ci, { c: c.name });
    const desc = fitDesc(`Every photography and videography service in ${c.name}: weddings, pre-wedding, newborn, studio, food, real estate and CamReels. Book within your budget.`);
    const faq = [[`Which photography services can I book in ${c.name}?`, `Weddings, pre-wedding, engagement, sangeet, mehendi, reception, newborn, studio, fashion, food, real estate, drone and reels.`], ...baseFaq(c.name, "photographers")];
    const meta = { title, desc, path: pathName, og: ogFor(`cities/${cs}-1`), schema: schema({ pathName, title, desc, faq, serviceName: `Photography services in ${c.name}`, serviceType: "Photographer booking", area: cityArea(c, { state: STATE[cs] }), crumbItems: [["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], ["All services", pathName]] }) };
    const group = (name) => Object.entries(SERVICES).filter(([, s]) => s.group === name).map(([k, s]) => [svcPath(k, cs), `${s.name} in ${c.name}`]);
    const html = `<main id="main" class="ct">${hero({ img: `cities/${cs}-2`, alt: `Photography in ${c.name}`, live: `Book online in ${c.name}`, hand: `Everything in ${c.name}`, h1: emCity(title.replace(/ \| Book A Shoot$/, ""), c.name), lede: `Weddings, pre-wedding, family, studio and business shoots in ${c.name}. ${M.style}`, cta: `Find my ${c.name} photographer`, anchor: "#why" })}${cards(c, "photo", ci, "photographers")}${STEPS_STRIP}${crumbs([["Home", "/"], ["Photographers", "/photographers"], [c.name, `/photographers/${cs}`], ["All services"]])}
${body(`${answer(`Every photography and videography service in ${c.name} is listed here. Pick a service, a locality or a booking style, share your budget once, and verified professionals accept. Book the best photographers in ${c.name}, within your budget.`)}<h2>Choose your shoot</h2><p>${esc(`Wedding, family, studio and business shoots in ${c.name} each have their own page below, with local places, tips and answers.`)}</p>`)}
${linkSection("Wedding", `Wedding services in ${c.name}`, group("Wedding").concat([[`/photographers/wedding/${cs}`, `Best wedding photographers in ${c.name}`]]))}
${linkSection("Family and studio", `Family and studio shoots in ${c.name}`, group("Family").concat(group("Studio")))}
${linkSection("Business", `Business shoots in ${c.name}`, group("Business"))}
${linkSection("Ways to book", `Booking styles in ${c.name}`, Object.entries(INTENTS).map(([k, x]) => [intentPath(k, cs), `${x.name} in ${c.name}`]))}
${linkSection("By locality", `Photographers by locality in ${c.name}`, LOC.map((l) => [hubPath(cs, l.s), `Photographers in ${l.n}`]))}
${linkSection("CamReels", `Reels by audience in ${c.name}`, Object.entries(AUDIENCES).map(([k, x]) => [audPath(k, cs), `Reels for ${x.label} in ${c.name}`]))}
${linkSection("Guides", `${c.name} guides`, guideList[cs] || [])}
${noFeeBlock()}${faqBlock(faq)}${final("photographers", c.name, `Find my ${c.name} photographer`)}</main>`;
    made += out(`photographers/services/${cs}.html`, meta, html);
  });


  /* ---------- 7. CamReels keyword pages: reels with DSLR, reels videographers, reels shoot, short videos ---------- */
  const kwKeys = Object.keys(KEYWORDS);
  const kwPath = (k, cs) => (cs ? `/camreels/${k}/${cs}` : `/camreels/${k}`);
  const CITY_TEMPLATES = [
    (c, M, PL) => `${c.name}'s light changes through the day. ${M.season.split(". ")[0]}. A DSLR copes with ${PL[0].n} in harsh sun and ${PL[3].n} at blue hour far better than a phone, and a gimbal keeps walking shots smooth on busy streets.`,
    (c, M, PL) => `${c.name} runs on ${M.industry}, so reels here are often made for local businesses, creators and events. A videographer who works in ${c.name} knows which places film well, such as ${andList(PL.slice(0, 3).map((p) => p.n))}.`,
    (c, M, PL) => `Photos and reels often come from the same session in ${c.name}. Popular backdrops include ${andList(PL.slice(0, 3).map((p) => p.n))}, and your photographer plans outfit changes so both sets match.`,
    (c, M, PL) => `A reels shoot in ${c.name} works best when planned around place and hour. ${PL[1].n}: ${lc(PL[1].tip)} ${PL[2].n}: ${lc(PL[2].tip)}`,
    (c, M, PL) => `Businesses and brands in ${c.name}, from ${M.industry.split(",")[0]} to local shops and events, book video shoots for launches, offers and stories. Share the brief and verified videographers who know ${c.name} accept.`,
    (c, M, PL) => `Short videos shot in ${c.name} get attention when they show somewhere people recognise, such as ${andList(PL.slice(0, 3).map((p) => p.n))}. A hook in the first two seconds does the rest.`,
    (c, M, PL) => `You can keep a reel budget low in ${c.name} by shooting a batch at one or two places, such as ${PL[0].n} and ${PL[4].n}, and planning outfits and ideas before the day.`,
  ];
  const NAT_CARDS = () => {
    const cities = list.filter((c) => c.video && c.video.count > 0).sort((a, b) => b.video.count - a.video.count).slice(0, 5);
    return cities.map((c) => card("video", c.name, (c.video.taglines || [])[0])).join("") + moreTile("verified reel videographers across India");
  };
  kwKeys.forEach((key, ki) => {
    const K = KEYWORDS[key];
    const steps = [["Share the idea", "Tell us what you are promoting, how many reels you want and where they will be posted."], ["Set your budget", "Pick a tier or your own amount. Only videographers who fit it respond."], ["Compare verified videographers", "Up to six accept. Chat and confirm one."], ["Shoot and receive edited reels", "Your videographer shoots on a DSLR with a gimbal and delivers edited files."]];
    // national page
    {
      const pathName = kwPath(key);
      const title = K.national.length > 60 ? K.national.slice(0, 60).replace(/\s+\S*$/, "") : K.national;
      usedTitles.add(title);
      const desc = fitDesc(`${K.name}: ${lc(K.lede.split(". ")[0])}. CamReels start from ₹4,000. Zero commission.`);
      const faq = [...K.faq, ["Does Book A Shoot charge a commission?", "No. Zero commission, no platform fee and no GST from Book A Shoot. You pay your videographer directly."]];
      const meta = { title, desc, path: pathName, og: "heroes/camreels.jpg", schema: schema({ pathName, title, desc, faq, serviceName: K.name, serviceType: "Reel videography", area: { "@type": "Country", name: "India" }, crumbItems: [["Home", "/"], ["CamReels", "/camreels"], [K.name, pathName]] }) };
      const html = `<main id="main" class="ct">${hero({ img: K.img, alt: `${K.name} shot with a DSLR and gimbal`, live: "CamReels", hand: K.hand, h1: esc(K.name === "Low Budget Reels" ? "Low Budget Reels, Edited and Ready" : K.name), lede: K.lede, cta: "Start my reel request" })}<section class="ct-sec ct-sec--white ct-sec--tight" id="handpicked"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">A few of the videographers on CamReels</span><h2>Book the best videographers, get edited reels</h2></div><div class="ct-cards">${NAT_CARDS()}</div></div></section>${STEPS_STRIP}${crumbs([["Home", "/"], ["CamReels", "/camreels"], [K.name]])}
${body(`${answer(`${K.lede} Share your idea and budget once, and up to six verified videographers accept. Every CamReels shoot uses a DSLR with a gimbal and includes editing.`)}<h2>${esc(K.name)}: how it works</h2>${K.what.map((t) => `<p>${esc(t)}</p>`).join("")}<h2>What you get</h2><ul class="ct-list">${K.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h2>How to book, step by step</h2><ol class="ct-tl">${steps.map(([h, p2]) => `<li><b>${esc(h)}.</b> ${esc(p2)}</li>`).join("")}</ol><p>CamReels start from ₹4,000, and you pay your videographer directly.</p>`)}
${linkSection("By city", `${K.name} in your city`, CITY_SLUGS.map((x) => [kwPath(key, x), `${K.name} in ${cityObj(x) ? cityObj(x).name : x}`]).concat([["/camreels", "CamReels home"]]))}
${linkSection("By audience", "Reels for every audience", Object.entries(AUDIENCES).map(([k, x]) => [`/camreels/${REEL_AUD_PAGE[k]}`, `Reels for ${x.label}`]))}
${linkSection("Related searches", "More ways to book reels", kwKeys.filter((x) => x !== key).map((x) => [kwPath(x), KEYWORDS[x].name]))}
${noFeeBlock()}${faqBlock(faq)}<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>Book the best videographers and get edited reels in a low budget.</h2><p>Takes about two minutes. Share your idea and budget, and verified videographers come to you.</p><a class="ct-btn ct-btn--big" href="${LOGIN}">Start my reel request ${arrow}</a></div></section></main>`;
      made += out(`camreels/${key}.html`, meta, html);
    }
    // the same keyword in each primary city
    CITY_SLUGS.forEach((cs, ci) => {
      const c = cityObj(cs);
      if (!c) return;
      const M = MC[cs];
      const PL = PLACES[cs];
      const pathName = kwPath(key, cs);
      const title = titleFor(K.titles, ci, { c: c.name });
      const pattern = fill(K.titles[ci % K.titles.length], { c: c.name });
      const desc = fitDesc(`${K.name} in ${c.name}: ${lc(K.lede.split(". ")[0])}. CamReels start from ₹4,000. Zero commission.`);
      const ideas = rot(M.reels, ki).slice(0, 3);
      const faq = [...K.faq, [`Which places in ${c.name} work for reels?`, `${andList(rot(PL, ki).slice(0, 3).map((p) => p.n))} are popular. Your videographer plans the shots, light and timing with you.`], ["Does Book A Shoot charge a commission?", "No. Zero commission, no platform fee and no GST from Book A Shoot. You pay your videographer directly."]];
      const meta = { title, desc, path: pathName, og: "heroes/camreels.jpg", schema: schema({ pathName, title, desc, faq, serviceName: `${K.name} in ${c.name}`, serviceType: "Reel videography", area: cityArea(c, { state: STATE[cs] }), crumbItems: [["Home", "/"], ["CamReels", "/camreels"], [K.name, kwPath(key)], [c.name, pathName]] }) };
      const html = `<main id="main" class="ct">${hero({ img: K.img, alt: `${K.name} in ${c.name}`, live: `CamReels in ${c.name}`, hand: K.hand, h1: emCity(pattern, c.name), lede: K.lede, cta: "Start my reel request" })}${cards(c, "video", ki, "reel videographers")}${STEPS_STRIP}${crumbs([["Home", "/"], ["CamReels", "/camreels"], [K.name, kwPath(key)], [c.name]])}
${body(`${answer(`To book ${K.label} in ${c.name}, share your idea, the number of reels and your budget once. Verified videographers who fit it accept, up to six, and you choose. Book the best videographers in ${c.name} and get edited reels in a low budget.`)}<h2>${esc(K.name)} in ${esc(c.name)}</h2>${K.what.map((t) => `<p>${esc(t)}</p>`).join("")}<p>${esc(CITY_TEMPLATES[(ki + ci) % CITY_TEMPLATES.length](c, M, PL))}</p><h2>What you get</h2><ul class="ct-list">${K.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<h2>Reel ideas that suit ${esc(c.name)}</h2><div class="ct-grid2">${ideas.map((r) => `<div class="ct-tile"><h3>${esc(uc(r))}</h3><p>${esc(`Shot on location in ${c.name} with a DSLR and gimbal, edited with a hook and a beat.`)}</p></div>`).join("")}</div>
<h2>How to book, step by step</h2><ol class="ct-tl">${steps.map(([h, p2]) => `<li><b>${esc(h)}.</b> ${esc(p2)}</li>`).join("")}</ol><p>${esc(`CamReels start from ₹4,000. Tell us what you are shooting in ${c.name}, and a verified videographer plans the shots.`)}</p>`)}
${linkSection(`More in ${c.name}`, `CamReels pages for ${c.name}`, kwKeys.filter((x) => x !== key).map((x) => [kwPath(x, cs), `${KEYWORDS[x].name} in ${c.name}`]).concat([[`/camreels/${cs}`, `CamReels in ${c.name}`], [kwPath(key), `${K.name} across India`]]))}
${linkSection(`${K.name}, other cities`, `${K.name} in other cities`, CITY_SLUGS.filter((x) => x !== cs).map((x) => [kwPath(key, x), `${K.name} in ${cityObj(x) ? cityObj(x).name : x}`]))}
${linkSection("By audience", `Reels for every audience in ${c.name}`, Object.entries(AUDIENCES).map(([k, x]) => [audPath(k, cs), `Reels for ${x.label} in ${c.name}`]))}
${noFeeBlock()}${faqBlock(faq)}<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>Book the best videographers in ${esc(c.name)} and get edited reels in a low budget.</h2><p>Takes about two minutes. Share your idea and budget, and verified videographers come to you.</p><a class="ct-btn ct-btn--big" href="${LOGIN}">Start my reel request ${arrow}</a></div></section></main>`;
      made += out(`camreels/${key}/${cs}.html`, meta, html);
    });
  });
  const keywordLinksHtml = (cs) => {
    const arr = cs ? kwKeys.map((k) => [kwPath(k, cs), `${KEYWORDS[k].name} in ${cityObj(cs) ? cityObj(cs).name : cs}`]) : kwKeys.map((k) => [kwPath(k), KEYWORDS[k].name]);
    return `<section class="ct-sec ct-sec--white" id="reel-keywords" aria-labelledby="rk-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Popular searches</span><h2 id="rk-h">Book the best videographers. Get edited reels in a low budget.</h2></div>${chips(arr)}</div></section>`;
  };

  // A compact block of chips for the existing city hub page, so every new page is one click from the hub.
  const linksHtml = (cs) => {
    const c = cityObj(cs);
    if (!c) return "";
    const arr = [[`/photographers/services/${cs}`, `All ${c.name} services`], ...Object.entries(SERVICES).map(([k, s]) => [svcPath(k, cs), `${s.name} in ${c.name}`]), ...Object.entries(INTENTS).map(([k, x]) => [intentPath(k, cs), `${x.name} in ${c.name}`]), ...LOCALITIES[cs].map((l) => [hubPath(cs, l.s), `Photographers in ${l.n}`]), ...Object.entries(AUDIENCES).map(([k, x]) => [audPath(k, cs), `Reels for ${x.label} in ${c.name}`]), ...(guideList[cs] || [])];
    return `<section class="ct-sec ct-sec--white" id="deep-links" aria-labelledby="dl-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Everything in ${esc(c.name)}</span><h2 id="dl-h">Book the best ${esc(c.name)} photographers for every shoot, within your budget</h2></div>${chips(arr)}</div></section>`;
  };
  return { made, guideList, linksHtml, keywordLinksHtml, cities: CITY_SLUGS, guideCards: guideList };
};
