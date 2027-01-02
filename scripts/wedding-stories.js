/* India's Wedding Stories 2027: a hub (/wedding-stories) and one page for each state (/wedding-stories/<state>).
   Content lives in scripts/data/wedding-stories-*.js. Called from generate-city-pages.js.
   SEO: keyword titles and descriptions, Article + FAQPage + BreadcrumbList + ItemList schema, city and state links.
   AEO/GEO: a quick-answer box, a key-facts table and plain question-and-answer sections that AI assistants can quote.
   SXO: jump links, a clear booking path, related states and short, scannable sections. */
const fs = require("fs");
const path = require("path");

const STORIES = [...require("./data/wedding-stories-1.js"), ...require("./data/wedding-stories-2.js"), ...require("./data/wedding-stories-3.js")];
const GEN = path.join(__dirname, "..", "generated-site");
const DATE = "2027-01-02";

module.exports = function writeWeddingStories(ctx) {
  const { shell, write, setMeta, picture, esc, faqBlock, crumbs, HOST, LOGIN, arrow } = ctx;
  let made = 0;
  const plain = (t) => t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
  const slugOf = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const hasCity = (name) => fs.existsSync(path.join(GEN, "photographers", `${slugOf(name)}.html`));
  const hasWedding = (name) => ["generated-site", "marketing-site"].some((d) => fs.existsSync(path.join(__dirname, "..", d, "photographers", "wedding", `${slugOf(name)}.html`)));
  const hasState = (slug) => fs.existsSync(path.join(GEN, "photographers", "state", `${slug}.html`));
  const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0]);
  const sq = (t) => `<span class="ct-squiggle">${t}</span>`;
  const customerCta = `<a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a>`;

  const fitTitle = (t) => {
    const first = t.split(" | ")[0];
    return first.length + 15 <= 60 ? `${first} | Book A Shoot` : first.length <= 60 ? first : first.slice(0, 57).replace(/\s+\S*$/, "") + "...";
  };
  const fitDesc = (d) => {
    let s = d.trim();
    if (s.length < 140) s += " Compare handpicked, verified photographers and book with zero commission.";
    if (s.length > 160) s = s.slice(0, 157).replace(/\s+\S*$/, "") + "...";
    return s;
  };

  const faqFor = (s) => [
    [`What are the main wedding traditions in ${s.name}?`, `${s.tl} Rituals and names vary by community and family, so confirm the sequence with your own family.`],
    [`How is the wedding date or Muhurat decided in ${s.name}?`, `${s.timing[0].toUpperCase()}${s.timing.slice(1)}. Confirm the final time with your family priest or religious authority, then share it with your photographer.`],
    [`How do I find the best wedding photographer in ${s.name}?`, `Compare real portfolios and check that the photographer understands your ceremony. On Book A Shoot you add your requirements once, see your budget first, and up to six manually verified, handpicked professionals matched to your budget respond, in minutes. Availability depends on your city.`],
    [`What makes wedding photography in ${s.name} challenging?`, `${s.ch} A photographer who knows the ceremony sequence can prepare for each of these.`],
    [`Which cities in ${s.name} can I book wedding photographers in?`, `Popular locations include ${list(s.cities)}. Coverage depends on the professionals registered on Camartes in each place, so add your city and date to see who is available.`],
    [`Does Book A Shoot charge a commission on ${s.name} wedding bookings?`, "No. Book A Shoot charges customers no commission, no platform fee and no GST. You pay the photographer directly, and your phone number is shared only with professionals who accept your request."],
  ];

  const sectionH = (id, hand, h2) => `<div class="ct-head"><span class="ct-hand">${esc(hand)}</span><h2 id="${id}">${h2}</h2></div>`;

  const statePage = (s, i) => {
    const route = `/wedding-stories/${s.slug}`;
    const title = fitTitle(s.title);
    const desc = fitDesc(s.desc);
    const faq = faqFor(s);
    const prev = STORIES[(i + STORIES.length - 1) % STORIES.length];
    const next = STORIES[(i + 1) % STORIES.length];
    const related = STORIES.filter((o) => o.slug !== s.slug && o.slug !== prev.slug && o.slug !== next.slug).filter((o, n) => (n + i) % 3 === 0).slice(0, 6);
    const words = [s.head, ...s.story, ...s.plan, ...s.photo, s.ch].join(" ").split(/\s+/).length;
    const cityChips = s.cities.map((c) => (hasCity(c) ? `<a class="ct-chip" href="/photographers/${slugOf(c)}">${esc(c)}</a>` : `<span class="ct-chip ct-chip--plain">${esc(c)}</span>`)).join("");
    const topCity = s.cities.find(hasCity);
    const stateLink = hasState(s.slug) ? `<a class="ct-btn ct-btn--ghost" href="/photographers/state/${s.slug}">All photographers in ${esc(s.name)}</a>` : "";

    const hero = `<section class="ct-hero">${picture(s.hero, `${s.name} wedding traditions and photography`, true)}<div class="ct-wrap"><span class="ct-hand">India's Wedding Stories 2027 &middot; ${esc(s.name)}</span><h1>${esc(s.title.split(" | ")[0])}</h1><p class="ct-hero__lede">${esc(s.head)}</p><div class="ct-btnrow">${customerCta}<a class="ct-btn ct-btn--ghost" href="#story">Read the story</a></div></div></section>`;

    const quick = `<section class="ct-sec ct-sec--tight"><div class="ct-wrap ct-guide"><div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${esc(s.tl)} To book a wedding photographer in ${esc(s.name)}, add your requirements once on Book A Shoot and get up to six manually verified, handpicked professionals in minutes, with zero commission.</p></div></div></section>`;

    const facts = `<section class="ct-sec ct-sec--white" aria-labelledby="facts-h"><div class="ct-wrap">${sectionH("facts-h", "At a glance", `${esc(s.name)} weddings, ${sq("key facts")}`)}<div class="ct-cmpwrap"><table class="ct-cmp ct-cmp--facts"><caption class="ct-cmp__cap">Key facts about weddings in ${esc(s.name)}</caption><tbody>
<tr><th scope="row">Rituals to know</th><td>${esc(s.ritual)}</td></tr>
<tr><th scope="row">How the date is chosen</th><td>${esc(s.timing)}</td></tr>
<tr><th scope="row">Photography challenges</th><td>${esc(s.ch)}</td></tr>
<tr><th scope="row">Popular locations</th><td>${esc(list(s.cities))}</td></tr>
<tr><th scope="row">Book with</th><td>Up to six verified, handpicked professionals matched to your budget, zero commission, pay the photographer directly</td></tr></tbody></table></div><p class="ct-fine">Customs differ between communities and families. This guide describes commonly documented practices, and your own family's tradition is always the right reference.</p>
<nav class="ct-searches" aria-label="On this page"><strong>On this page:</strong> <a href="#story">The cultural story</a> &middot; <a href="#plan">${esc(s.planH)}</a> &middot; <a href="#photo">${esc(s.photoH)}</a> &middot; <a href="#book">Book a photographer</a> &middot; <a href="#faq">Questions</a></nav></div></section>`;

    const body = `<section class="ct-sec" id="story" aria-labelledby="story-h"><div class="ct-wrap ct-prose">${sectionH("story-h", "The cultural story", esc(s.head))}${s.story.map((p) => `<p>${esc(p)}</p>`).join("")}</div></section>
<section class="ct-sec ct-sec--peach" id="plan" aria-labelledby="plan-h"><div class="ct-wrap ct-prose">${sectionH("plan-h", "Planning", esc(s.planH))}${s.plan.map((p) => `<p>${esc(p)}</p>`).join("")}</div></section>
<section class="ct-sec" id="photo" aria-labelledby="photo-h"><div class="ct-wrap ct-prose">${sectionH("photo-h", "Photography", esc(s.photoH))}${s.photo.map((p) => `<p>${esc(p)}</p>`).join("")}<div class="ct-callout"><strong>Photography challenges in ${esc(s.name)}</strong><p>${esc(s.ch)}</p></div><p>Choose a photographer whose portfolio shows ceremonies like yours, and share the ritual order and the priest's timings in advance. See <a href="/how-to-select-the-best-photographer">how to choose the best photographer</a> and <a href="/wedding-photography">wedding photography on Book A Shoot</a>.</p></div></section>
<section class="ct-sec ct-sec--white" id="book" aria-labelledby="book-h"><div class="ct-wrap ct-prose">${sectionH("book-h", "Book a photographer", `Wedding photographers in ${sq(esc(s.name))}`)}${s.book.map((p) => `<p>${esc(p)}</p>`).join("")}<div class="ct-chips">${cityChips}</div>
<div class="ct-flow__cta"><a class="ct-btn" href="${LOGIN}">Start booking</a>${stateLink}<a class="ct-btn ct-btn--ghost" href="/how-professionals-are-verified">How we verify professionals</a></div>
<ul class="ct-list"><li>Add your date, city and requirements once and see your budget before you send.</li><li>Up to six manually verified professionals matched in minutes. If one declines, another steps in, and you can tap Search again.</li><li>Zero commission and no platform fee. You pay the photographer directly, and your number stays private until they accept.</li></ul></div></section>`;

    const more = `<section class="ct-sec ct-sec--peach ct-sec--tight"><div class="ct-wrap">${sectionH("more-h", "Keep reading", "More of India's wedding stories")}<p class="ct-chips ct-chips--gap"><a class="ct-chip" href="/wedding-stories/${prev.slug}">&larr; ${esc(prev.name)}</a><a class="ct-chip" href="/wedding-stories/${next.slug}">${esc(next.name)} &rarr;</a>${related.map((o) => `<a class="ct-chip" href="/wedding-stories/${o.slug}">${esc(o.name)}</a>`).join("")}<a class="ct-chip" href="/wedding-stories">All states</a></p>${topCity ? `<p class="ct-searches">Also see: <a href="/photographers/${slugOf(topCity)}">Photographers in ${esc(topCity)}</a> ${hasWedding(topCity) ? ` &middot; <a href="/photographers/wedding/${slugOf(topCity)}">Wedding photographers in ${esc(topCity)}</a>` : ""} &middot; <a href="/why-you-can-trust-us">Why you can trust us</a> &middot; <a href="/compare">Book A Shoot vs other ways to book</a></p>` : ""}</div></section>`;

    const editorial = `<p class="ct-fine ct-wrap">Editorial series by Book A Shoot, the customer booking site from <a href="https://www.camartes.com/about-us" target="_blank" rel="noopener">Camartes</a>. Published ${DATE.split("-").reverse().join(" ")} for 2027 weddings. Traditions are described as commonly documented and vary by community, family and region. Confirm dates and customs with your family priest or religious authority.</p>`;

    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Article", "@id": `${HOST}${route}#article`, headline: s.title.split(" | ")[0], alternativeHeadline: s.head, description: desc, inLanguage: "en-IN", datePublished: DATE, dateModified: DATE, wordCount: words,
          image: `${HOST}/assets/img/${s.hero}.jpg`, keywords: s.kw, articleSection: "Indian wedding traditions",
          author: { "@id": "https://bookashoot.online/#organization" }, publisher: { "@id": "https://bookashoot.online/#organization" },
          mainEntityOfPage: `${HOST}${route}`, isPartOf: { "@id": `${HOST}/wedding-stories#collection` },
          about: [{ "@type": "AdministrativeArea", name: s.name, containedInPlace: { "@type": "Country", name: "India" } }, { "@type": "Thing", name: "Indian wedding traditions" }],
          speakable: { "@type": "SpeakableSpecification", cssSelector: [".ct-answer p", "h1"] } },
        { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Wedding stories", "/wedding-stories"], [s.name, route]].map((b, n) => ({ "@type": "ListItem", position: n + 1, name: b[0], item: `${HOST}${b[1]}` })) },
        { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      ],
    };
    const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], ["Wedding stories", "/wedding-stories"], [s.name]])}${quick}${facts}${body}${more}<div id="faq">${faqBlock(faq)}</div>${editorial}</main>`;
    write(`wedding-stories/${s.slug}.html`, setMeta(shell.top, { title, desc, path: route, og: `${s.hero}.jpg`, schema }) + main + shell.bottom);
    made += 1;
  };

  const hub = () => {
    const route = "/wedding-stories";
    const title = "India's Wedding Stories 2027: Rituals & Photographers";
    const desc = "A state-by-state guide to Indian wedding rituals, auspicious timing, regional traditions and wedding photography in 2027. Explore and book with Book A Shoot.";
    const faq = [
      ["How many wedding traditions are there in India?", "There is no single count. India's states, languages, faiths and communities each have their own wedding customs, and even within one state, rituals differ by community and family. This series explores them state by state."],
      ["How do families choose a wedding date in India?", "It depends on the community. Many Hindu families consult a regional Panchang and family priest for a Muhurat, Christian couples coordinate church and civil requirements, Sikh couples coordinate with the Gurdwara, and many indigenous communities follow their own customary processes."],
      ["How do I find a wedding photographer for a traditional ceremony?", "Look for a portfolio that shows ceremonies like yours, and share the ritual order and timings in advance. On Book A Shoot you add your requirements once and are matched with up to six manually verified, handpicked professionals in minutes."],
      ["Does Book A Shoot charge commission on wedding bookings?", "No. There is no commission, no platform fee and no GST from Book A Shoot. You pay the photographer directly."],
    ];
    const cards = STORIES.map((s) => `<li class="ct-role ct-story"><span class="ct-role__m">${esc(s.name)}</span><h3><a href="/wedding-stories/${s.slug}">${esc(s.head.split(":")[0])}</a></h3><p>${esc(s.tl.length > 170 ? s.tl.slice(0, 167).replace(/\s+\S*$/, "") + "..." : s.tl)}</p><a class="ct-btn ct-btn--ghost" href="/wedding-stories/${s.slug}">Read ${esc(s.name)} wedding story</a></li>`).join("");
    const hero = `<section class="ct-hero">${picture("home/occ-01", "An Indian wedding ceremony", true)}<div class="ct-wrap"><span class="ct-hand">Editorial series by Book A Shoot</span><h1>India's Wedding Stories 2027</h1><p class="ct-hero__lede">${STORIES.length} states. ${STORIES.length} cultural legacies. A thousand ways to celebrate love. The ultimate guide to Indian wedding rituals, auspicious timings, regional traditions and photography.</p><div class="ct-btnrow">${customerCta}<a class="ct-btn ct-btn--ghost" href="#states">Choose your state</a></div></div></section>`;
    const intro = `<section class="ct-sec ct-sec--tight"><div class="ct-wrap ct-guide"><div class="ct-answer"><span class="ct-hand">The quick answer</span><p>India does not celebrate marriage in just one way. Across its states, weddings bring together different languages, faiths, communities, traditional clothing, music, food and sacred ceremonies. This series explains each state's traditions and how to plan the photography, and Book A Shoot matches you with up to six manually verified, handpicked photographers in minutes, with zero commission.</p></div></div></section>
<section class="ct-sec"><div class="ct-wrap ct-prose"><p>In one family, a wedding begins with the exchange of betel leaves. In another, a bride and groom exchange garlands beneath a beautifully decorated mandap. Somewhere else, a sacred fire witnesses seven steps, while in another community, a couple walks around the Guru Granth Sahib.</p><p>Some ceremonies begin at sunrise. Others unfold in the evening or continue through the night. Some families consult a traditional astrologer to select a Vivah Muhurat. Others follow a church calendar, Islamic marriage requirements or their community's own customary arrangements.</p><p>In 2027, wedding celebrations are also changing. Couples are combining traditional rituals with contemporary photography, cinematic wedding films, destination celebrations, social media reels and personalised experiences.</p><p>But one thing remains constant: a wedding is a story that deserves to be remembered. Book A Shoot explores these stories through the cultural richness of India's states and connects the traditions of marriage with the art of professional photography.</p></div></section>`;
    const grid = `<section class="ct-sec ct-sec--peach" id="states" aria-labelledby="states-h"><div class="ct-wrap">${sectionH("states-h", "State by state", `Choose a state, ${sq("read its wedding story")}`)}<ul class="ct-roles ct-roles--3">${cards}</ul></div></section>`;
    const cta = `<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>Book a photographer who understands your ceremony.</h2><p>Add your requirements once, see your budget first and meet up to six verified professionals in minutes.</p><div class="ct-btnrow ct-btnrow--c">${customerCta}<a class="ct-btn ct-btn--ghost" href="/how-professionals-are-verified">How we verify</a></div></div></section>`;
    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "CollectionPage", "@id": `${HOST}${route}#collection`, url: `${HOST}${route}`, name: "India's Wedding Stories 2027", description: desc, inLanguage: "en-IN", datePublished: DATE, dateModified: DATE,
          publisher: { "@id": "https://bookashoot.online/#organization" }, isPartOf: { "@id": "https://bookashoot.online/#website" } },
        { "@type": "ItemList", itemListElement: STORIES.map((s, n) => ({ "@type": "ListItem", position: n + 1, name: `${s.name} wedding traditions and photography`, url: `${HOST}/wedding-stories/${s.slug}` })) },
        { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Wedding stories", route]].map((b, n) => ({ "@type": "ListItem", position: n + 1, name: b[0], item: `${HOST}${b[1]}` })) },
        { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      ],
    };
    const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], ["Wedding stories"]])}${intro}${grid}${faqBlock(faq)}${cta}</main>`;
    write("wedding-stories.html", setMeta(shell.top, { title, desc, path: route, og: "home/occ-01.jpg", schema }) + main + shell.bottom);
    made += 1;
  };

  hub();
  STORIES.forEach(statePage);
  return { made, stories: STORIES };
};
