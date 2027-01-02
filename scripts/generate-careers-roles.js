#!/usr/bin/env node
/* Writes the extra role pages in marketing-site/careers/ (SEO Strategist, Telecaller, Customer Support Executive)
   from the Full Stack Developer page, which stays the template for the head, header and footer.
   Run: node scripts/generate-careers-roles.js   (the output is committed like the other marketing pages) */
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "marketing-site", "careers");
const TEMPLATE = fs.readFileSync(path.join(DIR, "full-stack-developer.html"), "utf8");
const HOST = "https://bookashoot.online";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const li = (a) => a.map((x) => `<li>${x}</li>`).join("");

const ROLES = [
  {
    slug: "seo-strategist",
    name: "SEO Strategist",
    disc: "SEO Strategist (Remote)",
    title: "Hiring SEO Strategist (Remote) | Book A Shoot Careers",
    desc: "Remote SEO Strategist job at Book A Shoot by Camartes: own keyword strategy, technical SEO and content for India's photographer booking site. Apply online.",
    chips: ["Remote, India", "Full time", "1 to 5 years", "Immediate joining"],
    lede: "Own organic growth for a photographer booking platform that covers hundreds of Indian cities. Strategy, technical SEO, content and reporting, end to end.",
    about: "Book A Shoot is the customer booking site from Camartes. It has city, service and guide pages across India, and organic search is our main way of reaching people who need a photographer.",
    role: "You will decide what we rank for and make it happen: keyword research, page plans, technical fixes, content briefs, internal links and reporting. You will work directly with the founder and the developers, so ideas ship quickly.",
    does: ["Build and own the keyword map for cities, services and guides across India", "Run technical SEO: crawling, indexing, sitemaps, structured data, Core Web Vitals", "Plan and brief new pages, guides and FAQs, and review them before they go live", "Improve titles, descriptions, headings and internal links page by page", "Track rankings, clicks and conversions in Search Console and GA4, and report weekly", "Build trust signals: Google Business Profile, listings and quality backlinks", "Optimise for AI answers and search features as well as classic results"],
    looking: ["1 to 5 years in SEO, ideally for a marketplace or local-services site", "Strong with Search Console, GA4 and a crawler such as Screaming Frog", "Understands technical SEO, schema and programmatic pages", "Writes clear briefs and can edit copy for search and for people", "Comfortable with data, and able to explain it simply", "Curious about AI search and answer engines"],
    good: ["Experience with Indian local search and multi-city sites", "Basic HTML and JavaScript", "Telugu, Hindi or other Indian languages"],
    fits: ["Self-driven people who own results", "Clear thinkers who prioritise by impact", "People who test, measure and improve"],
    why: ["A large, growing site with real search potential", "Direct access to decision makers", "Remote work anywhere in India", "A small team and a fast pace"],
    faq: [
      ["Is the SEO Strategist job remote?", "Yes. This is a remote role anywhere in India. You will work with our team in Vijayawada and Hyderabad online."],
      ["Do I need experience with marketplaces?", "It helps, but it is not required. We value strong fundamentals, clear thinking and results you can show."],
      ["What tools will I use?", "Google Search Console, GA4, a site crawler, keyword tools and our own page generators. The team will get you access on day one."],
      ["How do I apply?", "Fill in the short form on this page with a link to your LinkedIn or portfolio and a note about an SEO result you are proud of. You can also write to info@bookashoot.online."],
    ],
    skills: "Technical SEO, keyword research, Google Search Console, GA4, schema markup, content strategy, local SEO",
    qual: "1 to 5 years of SEO experience",
    months: 12, remote: true, id: "SEO-REMOTE-2027", noteLabel: "Tell us about an SEO result you are proud of", urlLabel: "LinkedIn or portfolio", notePlaceholder: "What you ranked, the steps you took and the result.",
  },
  {
    slug: "telecaller-remote",
    name: "Telecaller (Remote)",
    disc: "Telecaller (Remote)",
    title: "Hiring Telecaller, Work From Home | Book A Shoot Careers",
    desc: "Remote telecaller job at Book A Shoot by Camartes: call and follow up photographers and customers, work from home anywhere in India. Freshers welcome. Apply.",
    chips: ["Remote, India", "Full time", "Freshers welcome", "Immediate joining"],
    lede: "Call and follow up photographers, studios and customers from home, and help them get set up and booked. Clear voice, patience and Telugu, Hindi or English.",
    about: "Book A Shoot connects customers with verified photographers and videographers across India, and Camartes onboards those professionals. Telecallers keep both sides moving.",
    role: "You will phone photographers and studios who registered on Camartes and follow up until their profile is complete and approved. You will also follow up customers who started a request, so they get matched with the right professional.",
    does: ["Call newly registered photographers, studios and rental owners and welcome them", "Follow up until profile, KYC and services are complete and they are live", "Call customers who started a request and help them finish it", "Explain how booking and requests work in simple words", "Answer doubts, and pass technical problems to the support team", "Log every call and the next follow-up date, every day", "Work towards weekly targets for calls and completed set-ups"],
    looking: ["Fluent Telugu, and good Hindi or English", "A clear, polite and patient voice on the phone", "Own smartphone and a stable internet connection", "Can work fixed daily calling hours from home", "Minimum 12th pass. Telecalling or sales experience is a plus", "Basic comfort with spreadsheets or a CRM"],
    good: ["Experience in customer support or sales", "Other South Indian languages", "Knowledge of photography or events"],
    fits: ["Friendly people who enjoy talking", "Patient follow-up specialists", "Organised people who keep notes"],
    why: ["Work from home anywhere in India", "Fixed pay with incentives (details at interview)", "Training and call scripts provided", "Growth into team lead and support roles"],
    faq: [
      ["Is this telecaller job work from home?", "Yes, it is fully remote. You need a smartphone, a stable internet connection and a quiet place for calls."],
      ["Whom will I call?", "Photographers, studios and rental owners who registered on Camartes, and customers who started a request on Book A Shoot. They have asked for help, so these are not cold calls."],
      ["Can freshers apply?", "Yes. We give you scripts and training. A good voice and patience matter most."],
      ["How do I apply?", "Fill in the short form on this page, or write to info@bookashoot.online with Telecaller in the subject line."],
    ],
    skills: "Telecalling, follow-up, communication, Telugu, Hindi, English, CRM",
    qual: "12th pass or above; telecalling experience is a plus",
    months: 0, remote: true, id: "TELE-REMOTE-2027", noteLabel: "Tell us about yourself", urlLabel: "LinkedIn or resume link (optional)", notePlaceholder: "Languages you speak, your experience and why you want this role.", optionalUrl: true,
  },
  {
    slug: "customer-support-executive",
    name: "Customer Support Executive",
    disc: "Customer Support Executive (Remote)",
    title: "Hiring Customer Support Executive, Remote | Book A Shoot",
    desc: "Remote Customer Support Executive job at Book A Shoot by Camartes: help customers and photographers on tickets, calls and email. Freshers welcome. Apply.",
    chips: ["Remote, India", "Full time", "Freshers welcome", "Immediate joining"],
    lede: "Be the friendly voice behind every booking. Help customers and photographers on tickets, calls and email, and solve problems quickly.",
    about: "Book A Shoot customers book photographers and videographers for weddings, events and reels. Good support is a big part of why they trust us.",
    role: "You will answer questions, solve problems and keep customers and photographers informed, and pass real product problems to the team so they get fixed.",
    does: ["Answer support tickets, calls and email in a clear, friendly way", "Help customers with requests, budgets, matching and changes to their requirements", "Help photographers and studios with registration, KYC and requests", "Fix what you can at once, and escalate the rest with full details", "Follow every issue until it is closed", "Tell the team which problems come up most", "Keep careful notes so anyone can continue a conversation"],
    looking: ["Excellent written English and fluent Telugu or Hindi", "Polite, patient and good at explaining steps simply", "Own laptop or smartphone and a stable internet connection", "Minimum 12th pass. Support or BPO experience is a plus", "Comfortable with fixed shifts from home", "Calm under pressure and careful with customer data"],
    good: ["Experience with a helpdesk tool", "Other Indian languages", "Interest in photography or events"],
    fits: ["Empathetic communicators", "Problem solvers who follow through", "People who like helping"],
    why: ["Work from home anywhere in India", "Fixed pay (details at interview)", "Full product training", "Growth into senior support and operations"],
    faq: [
      ["Is the customer support job remote?", "Yes, it is a remote role anywhere in India."],
      ["What will I support?", "Customers booking photographers on Book A Shoot, and photographers and studios using Camartes, through tickets, calls and email."],
      ["Do I need experience?", "No. Clear communication and patience matter most, and we train you on the product."],
      ["How do I apply?", "Fill in the short form on this page, or write to info@bookashoot.online with Customer Support in the subject line."],
    ],
    skills: "Customer support, written communication, ticket handling, empathy, Telugu, Hindi, English",
    qual: "12th pass or above; customer support experience is a plus",
    months: 0, remote: true, id: "CSE-REMOTE-2027", noteLabel: "Tell us about yourself", urlLabel: "LinkedIn or resume link (optional)", notePlaceholder: "Languages you speak, your experience and why you want this role.", optionalUrl: true,
  },
];

const chipStyle = "background:#FF6B35;color:#111827;font-weight:700;border-radius:999px;padding:7px 16px;font-size:14px";
const sec = (h, inner, first) => `<h2 class="h2"${first ? "" : ' style="margin-top:36px"'}>${h}</h2>${inner}`;

function main(r) {
  return `<main id="main"><section class="section section--beige" style="padding-top:140px"><div class="wrap" style="max-width:860px;margin:0 auto;padding:0 20px 40px">
<nav aria-label="Breadcrumb" style="font-size:14px;margin-bottom:14px"><a href="/">Home</a> / <a href="/careers">Careers</a> / <span>${esc(r.name)}</span></nav>
<span style="font:700 13px 'DM Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#C2410C">We are hiring now</span>
<h1 style="margin:8px 0 14px">Hiring: ${esc(r.name)}</h1>
<p class="lede">${esc(r.lede)}</p>
<ul style="list-style:none;padding:0;margin:20px 0;display:flex;flex-wrap:wrap;gap:10px">${r.chips.map((c) => `<li style="${chipStyle}">${esc(c)}</li>`).join("")}</ul>
<p><a class="btn" href="#apply">Apply for this role</a></p>
</div></section>
<section class="section"><div class="wrap" style="max-width:860px;margin:0 auto;padding:20px 20px 40px">
${sec("About Book A Shoot and Camartes", `<p class="lede">${esc(r.about)}</p>`, true)}
${sec("The role", `<p>${esc(r.role)}</p>`)}
${sec("What you will do", `<ul>${li(r.does.map(esc))}</ul>`)}
${sec("What we are looking for", `<ul>${li(r.looking.map(esc))}</ul><h3 style="margin-top:24px">Good to have</h3><ul>${li(r.good.map(esc))}</ul>`)}
${sec("The kind of person who fits", `<ul>${li(r.fits.map(esc))}</ul>`)}
${sec("Why join us", `<ul>${li(r.why.map(esc))}</ul>`)}
<p style="margin-top:20px"><b>This is an immediate hiring role.</b> You can also see roles at <a href="https://www.camartes.com/jobs" target="_blank" rel="noopener">Camartes</a>, the company behind Book A Shoot, including Field Executive jobs in Hyderabad, Vijayawada and Visakhapatnam.</p>
</div></section>
<section class="section section--beige" id="apply"><div class="wrap" style="max-width:720px;margin:0 auto;padding:40px 20px 70px">
<div id="a-box" style="background:#fff;border:2px solid #111827;border-radius:24px;box-shadow:8px 8px 0 #FF6B35;padding:30px 26px">
<h2 class="h2" id="a-h">Apply for ${esc(r.name)}</h2>
<form id="a-form" novalidate>
<div class="field"><label for="a-name">Full name <i>*</i></label><input id="a-name" type="text" autocomplete="name" required></div>
<div class="form-row"><div class="field"><label for="a-email">Email address <i>*</i></label><input id="a-email" type="email" autocomplete="email" required></div>
<div class="field"><label for="a-phone">WhatsApp / mobile <i>*</i></label><input id="a-phone" type="tel" autocomplete="tel" required placeholder="+91"></div></div>
<div class="form-row"><div class="field"><label for="a-city">Your city <i>*</i></label><input id="a-city" type="text" autocomplete="address-level2" required placeholder="City"></div>
<div class="field"><label for="a-exp">Years of experience</label><input id="a-exp" type="text" inputmode="numeric" placeholder="0 if fresher"></div></div>
<div class="field"><label for="a-url">${esc(r.urlLabel)}${r.optionalUrl ? "" : " <i>*</i>"}</label><input id="a-url" type="url"${r.optionalUrl ? "" : " required"} placeholder="https://"></div>
<div class="field"><label for="a-note">${esc(r.noteLabel)} <i>*</i></label><textarea id="a-note" required placeholder="${esc(r.notePlaceholder)}"></textarea></div>
<button class="btn btn--ink" type="submit" id="a-btn">Submit application</button>
<p id="a-msg" role="status" aria-live="polite" style="margin-top:12px;font-weight:600"></p>
</form></div></div></section>
<section class="section"><div class="wrap" style="max-width:860px;margin:0 auto;padding:10px 20px 60px"><h2 class="h2">Questions about this role</h2><div>${r.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div></section>
<script>
(function(){var f=document.getElementById("a-form"),m=document.getElementById("a-msg"),b=document.getElementById("a-btn");
f.addEventListener("submit",function(e){e.preventDefault();var g=function(i){return document.getElementById(i).value.trim()};
if(!g("a-name")||!/^\\S+@\\S+\\.\\S+$/.test(g("a-email"))||!g("a-phone")||!g("a-city")||${r.optionalUrl ? "" : '!g("a-url")||'}!g("a-note")){m.style.color="#C2410C";m.textContent="Please fill in every field marked with a star, with a valid email.";return}
b.disabled=true;m.style.color="#111827";m.textContent="Sending...";
fetch("/api/careers/pitch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName:g("a-name"),email:g("a-email"),phone:g("a-phone"),selectedDiscipline:${JSON.stringify(r.disc)},currentCity:g("a-city"),experience:g("a-exp"),portfolioLink:g("a-url"),coverNote:g("a-note")})})
.then(function(r){if(!r.ok)throw 0;f.hidden=true;document.getElementById("a-h").textContent="Application received";m.style.color="#111827";m.textContent="Thank you. Our team will review it and get in touch."})
.catch(function(){b.disabled=false;m.style.color="#C2410C";m.textContent="Could not send. Please email info@bookashoot.online."})})})();
</script></main>`;
}

function schema(r) {
  const url = `${HOST}/careers/${r.slug}`;
  const description = `<p>${r.about} ${r.role}</p><p><b>Responsibilities:</b> ${r.does.join("; ")}.</p><p><b>Requirements:</b> ${r.looking.join("; ")}.</p><p><b>Good to have:</b> ${r.good.join("; ")}.</p>`;
  const job = {
    "@type": "JobPosting", title: r.name, description, datePosted: "2027-01-02", validThrough: "2027-06-30T23:59:59+05:30", employmentType: "FULL_TIME", directApply: true,
    industry: "Internet Marketplace, Photography",
    hiringOrganization: { "@type": "Organization", name: "Camartes", sameAs: "https://camartes.com", logo: `${HOST}/applogo.png` },
    jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "India" },
    experienceRequirements: { "@type": "OccupationalExperienceRequirements", monthsOfExperience: r.months },
    skills: r.skills, qualifications: r.qual, url, identifier: { "@type": "PropertyValue", name: "Camartes", value: r.id },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": `${url}#webpage`, url, name: r.title, description: r.desc, inLanguage: "en-IN", isPartOf: { "@id": `${HOST}/#website` } },
      job,
      { "@type": "BreadcrumbList", itemListElement: [["Home", `${HOST}/`], ["Careers", `${HOST}/careers`], [r.name, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
      { "@type": "FAQPage", mainEntity: r.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
}

function render(r) {
  const url = `${HOST}/careers/${r.slug}`;
  let h = TEMPLATE;
  h = h.replace(/<title>.*?<\/title>/s, `<title>${esc(r.title)}</title>`);
  h = h.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(r.desc)}$2`);
  h = h.split("https://bookashoot.online/careers/full-stack-developer").join(url);
  h = h.split("Hiring Full Stack Developer (0-4 Yrs), Hyderabad | Camartes").join(esc(r.title));
  h = h.split("Hiring a Full Stack Developer in Hyderabad, 0-4 years experience. Build React Native, React and FastAPI on PostgreSQL for a live marketplace. Apply now.").join(esc(r.desc));
  h = h.replace(/<script type="application\/ld\+json">.*?<\/script>/s, () => `<script type="application/ld+json">${JSON.stringify(schema(r)).replace(/</g, "\\u003c")}</script>`);
  h = h.replace(/<main id="main">[\s\S]*<\/main>/, () => main(r));
  return h;
}

for (const r of ROLES) {
  fs.writeFileSync(path.join(DIR, `${r.slug}.html`), render(r));
  console.log("wrote", `marketing-site/careers/${r.slug}.html`, "title", r.title.length, "desc", r.desc.length);
}
