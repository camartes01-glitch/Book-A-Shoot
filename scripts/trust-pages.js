/* Four trust and recruitment pages, built with the same look as the city pages (called from generate-city-pages.js):
   /join-as-a-photographer, /compare, /how-professionals-are-verified, /why-you-can-trust-us.
   Join steps, fees and verification facts come from the Camartes website (camartes.com/how-to-join and /trust-and-verification). */
module.exports = function writeTrustPages(ctx) {
  const { shell, write, setMeta, picture, esc, faqBlock, crumbs, HOST, LOGIN, arrow } = ctx;
  const CAM = "https://www.camartes.com";
  const cam = (p, text) => `<a href="${CAM}${p}" target="_blank" rel="noopener">${text}</a>`;
  const REGISTER = `${CAM}/login?mode=signup`;
  const RS = "\u20B9";
  let made = 0;

  const plain = (t) => t.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#64;/g, "@");
  const page = ({ path_, title, desc, og, hero, body, faq, crumb, extraSchema = [] }) => {
    if (title.length > 60) console.warn(`trust-pages: title ${title.length} chars: ${path_}`);
    if (desc.length < 140 || desc.length > 160) console.warn(`trust-pages: description ${desc.length} chars: ${path_}`);
    const meta = { title, desc, path: path_, og: og.endsWith(".jpg") ? og : og + ".jpg", schema: { "@context": "https://schema.org", "@graph": [
      { "@type": "WebPage", "@id": `${HOST}${path_}#webpage`, url: `${HOST}${path_}`, name: title, description: desc, inLanguage: "en-IN", isPartOf: { "@id": "https://bookashoot.online/#website" }, publisher: { "@id": "https://bookashoot.online/#organization" } },
      { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], [crumb, path_]].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b[0], item: `${HOST}${b[1]}` })) },
      { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: plain(a) } })) },
      ...extraSchema,
    ] } };
    const main = `<main id="main" class="ct">${hero}${crumbs([["Home", "/"], [crumb]])}${body}${faqBlock(faq.map(([q, a]) => [q, plain(a)]))}</main>`;
    write(`${path_.replace(/^\//, "")}.html`, setMeta(shell.top, meta) + main + shell.bottom);
    made += 1;
  };
  const heroBlock = ({ img, alt, hand, h1, lede, primary, ghost }) =>
    `<section class="ct-hero">${picture(img, alt, true)}<div class="ct-wrap"><span class="ct-hand">${esc(hand)}</span><h1>${h1}</h1><p class="ct-hero__lede">${esc(lede)}</p><div class="ct-btnrow">${primary}${ghost || ""}</div></div></section>`;
  const head = (hand, h2, p, id) => `<div class="ct-head"><span class="ct-hand">${esc(hand)}</span><h2 id="${id}">${h2}</h2>${p ? `<p>${p}</p>` : ""}</div>`;
  const sec = (id, inner, cls = "") => `<section class="ct-sec ${cls}" aria-labelledby="${id}"><div class="ct-wrap">${inner}</div></section>`;
  const answer = (t) => `<section class="ct-sec ct-sec--tight"><div class="ct-wrap ct-guide"><div class="ct-answer"><span class="ct-hand">The quick answer</span><p>${t}</p></div></div></section>`;
  const tiles = (items) => `<div class="ct-tg">${items.map(([t, p]) => `<div class="ct-tg__c"><span class="ct-ok">&#10003;</span><h3>${t}</h3><p>${p}</p></div>`).join("")}</div>`;
  const flow = (items) => `<ol class="ct-flow">${items.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join("")}</ol>`;
  const finalCta = (h2, p, btn, ghost = "") => `<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>${h2}</h2><p>${p}</p><div class="ct-btnrow ct-btnrow--c">${btn}${ghost}</div></div></section>`;
  const customerCta = `<a class="ct-btn ct-btn--big" href="${LOGIN}">Start booking ${arrow}</a>`;
  const sq = (t) => `<span class="ct-squiggle">${t}</span>`;

  /* ======================= 1. JOIN AS A PHOTOGRAPHY PROFESSIONAL ======================= */
  {
    const faq = [
      ["Where do I join as a photographer for Book A Shoot requests?", "On Camartes. Book A Shoot is the customer website. Professionals register, get verified and receive requests on Camartes (camartes.com). Use the Register button on this page or open camartes.com/how-to-join."],
      ["Do I have to pay to join?", "No. Registration is free and Camartes takes no commission on what you earn. You recharge your wallet once when you want to get requests first, and a small fee is taken only when you say yes to a request."],
      ["How long does approval take?", "Usually a day or two after your profile, KYC and at least one service are complete. The Camartes team reviews everything by hand."],
      ["Can I be both a freelancer and a studio?", "Yes. Choose Both in your profile and add services from each side. One account can hold as many services as you like."],
      ["What if I do not get approved?", "Check that every required detail is filled in, your Aadhaar KYC is complete and one service is set up, then write to the Camartes support team. They tell you exactly what to fix."],
      ["Who sees my phone number?", "Customers see your profile and portfolio first. Contact details open only after you accept a request, and the customer's details open to you at the same moment."],
      ["How do I never miss a request?", "Turn on notifications, full-screen alerts and unrestricted battery in the Camartes app. A new request rings like a call between 9 AM and 9 PM India time, and you have about an hour to respond."],
    ];
    const steps = [
      ["Register free", "Create your account on the Camartes website or in the Android or iPhone app with your email and mobile number. It takes a couple of minutes and costs nothing."],
      ["Set up your profile", "Fill every required box. Accurate details are approved faster. Full name, gender and mobile number; city, state and home address; your 12 digit Aadhaar number with photos of the front and back; a recent electricity or gas bill; Freelancer, Business or Both; two reference contacts (at least one family); optional Facebook, Instagram and YouTube links."],
      ["Complete Aadhaar KYC", "In the app open Account, then KYC Verification. Tap Aadhaar Verification, sign in on the government DigiLocker screen, check the details that come back and submit. Your Aadhaar details stay private."],
      ["Add your services", "Open Account, then My Services &amp; Rates. Add everything you offer. For each service fill in the profile (photo, name, tagline, city where you want requests), the details (specialties, equipment, what is included), the pricing and the portfolio (up to 10 of your best pictures plus social links). Studios also choose a budget tier."],
      ["Wait for admin approval", "The Camartes team reviews your profile, documents, portfolio and services by hand, usually within a day or two. You get a notification when you are approved. If something needs a fix, they tell you what it is."],
      ["Recharge once to get requests first", `Add ${RS}1,000 (freelance services) or ${RS}2,000 (business services) to your wallet once. Recharged members get new requests in their city before everyone else. A small fee comes out of the wallet only when you accept a request. Amounts are as published on Camartes.`],
      ["Turn on your alarm and wait for requests", "Switch on notifications and full-screen alerts so your phone rings for every new request. Open Bookings, then Incoming Requests, any time to see what is waiting."],
    ];
    const hero = heroBlock({ img: "heroes/photographers", alt: "Photographers at work, ready to join Camartes", hand: "Photographers, videographers and studios", h1: "Join as a <em>photography professional</em>",
      lede: "Customers book on Book A Shoot. Professionals join on Camartes. Register free, get verified and start receiving event and reel requests in your city.",
      primary: `<a class="ct-btn ct-btn--big" href="${REGISTER}" target="_blank" rel="noopener">Register on Camartes ${arrow}</a>`, ghost: `<a class="ct-btn ct-btn--ghost" href="#steps">See every step</a>` });
    const body = answer(`To get Book A Shoot customer requests you join on ${cam("/how-to-join", "Camartes")}, not on this website. <b>Register free, verify your Aadhaar with DigiLocker, add your services, get approved by the Camartes team (usually 1 to 2 days), then recharge your wallet once</b> to receive requests in your city first. Camartes takes no commission.`)
      + sec("who-h", `${head("Who can join", `Every kind of ${sq("photography professional")}`, "One Camartes account can hold as many services as you offer.", "who-h")}
<div class="ct-grid3"><div class="ct-tile"><h3>Freelancers</h3><p>${cam("/services/photographer", "Photographers")}, ${cam("/services/videographer", "videographers")}, ${cam("/services/drone", "drone and fly cam operators")}, ${cam("/services/video-editor", "video editors")} and ${cam("/services/album-designer", "album designers")}.</p></div>
<div class="ct-tile"><h3>Businesses</h3><p>${cam("/services/photography-firm", "Photography studios")}, ${cam("/services/camera-rental", "camera rental")}, ${cam("/services/led-wall", "LED wall")}, ${cam("/services/live-streaming", "live streaming")}, ${cam("/services/outdoor-studio", "outdoor studios")}, ${cam("/services/editing-studio", "editing studios")}, ${cam("/services/printing-lab", "printing labs")}, ${cam("/services/service-centre", "service centres")} and ${cam("/services/software-services", "software services")}.</p></div>
<div class="ct-tile"><h3>Both</h3><p>A photographer who also runs a studio chooses <b>Both</b> and gets requests for each service from the same account.</p></div></div>`, "ct-sec--white")
      + sec("rules-h", `${head("Four simple rules", `How joining works, ${sq("in plain words")}`, "", "rules-h")}
${tiles([["Joining is free", "Creating your account and profile costs nothing. Camartes takes no commission on what you earn."], ["Recharge once for priority", "A one-time wallet recharge gets you new requests in your city before members who have not recharged."], ["You pay only when you say yes", "You read the date, place and budget first. Saying no costs nothing. A small fee comes from your wallet only when you accept."], ["Add as many services as you like", "Photographer, videographer, drone, editor, studio and more, all under one account."]])}`)
      + sec("steps", `${head("Step by step", `From sign up to your ${sq("first request")}`, `Keep your Aadhaar card, a recent electricity or gas bill and two reference contacts beside you. The same steps are on ${cam("/how-to-join", "camartes.com/how-to-join")}.`, "steps-h")}${flow(steps)}
<div class="ct-flow__cta"><a class="ct-btn" href="${REGISTER}" target="_blank" rel="noopener">Register on Camartes</a><a class="ct-btn ct-btn--ghost" href="${CAM}/how-to-join" target="_blank" rel="noopener">Read the full Camartes guide</a></div>`, "ct-sec--peach")
      + sec("flow-h", `${head("After you are approved", `How a ${sq("Book A Shoot request")} reaches you`, "", "flow-h")}${flow([
        ["A customer sends a request on Book A Shoot", "They add the occasion, date, place, services and budget. It goes to up to six approved members who serve that city, and recharged members come first."],
        ["Your phone rings", "A new request rings like a call on a full screen between 9 AM and 9 PM India time. At night you get a quiet notification and the ring starts at 9 AM."],
        ["You see the whole request before paying anything", "Budget, event type, every event day and timing, venue, city, deliverables and delivery date."],
        ["Accept within about an hour", "If you do not accept in time, another member can take the request. Not your kind of shoot? Decline at no cost."],
        ["The fee comes from your wallet only when you accept", "The customer pays Camartes nothing."],
        ["Chat, call and agree", "Customer contact details unlock when you accept. Agree your price, advance and delivery date directly. Camartes takes no commission."],
      ])}`)
      + sec("studio-h", `${head("For studios", `Choose your ${sq("budget tier")}`, "A photography studio picks one tier. Requests with a matching budget come to you first. You can change it any time.", "studio-h")}
<div class="ct-tiers"><div class="ct-tier"><span class="ct-tier__n">1</span><h3>Basic: ${RS}50,000 to ${RS}2 lakh</h3><p>Intimate weddings, private ceremonies, pre-wedding portraits and smaller corporate events.</p></div>
<div class="ct-tier ct-tier--mid"><span class="ct-tier__n">2</span><h3>Medium: ${RS}2 lakh to ${RS}5 lakh</h3><p>Multi-day weddings, cinematic multi-camera films and brand campaigns.</p></div>
<div class="ct-tier ct-tier--signature"><span class="ct-tier__n">3</span><h3>Elite: ${RS}5 lakh and above</h3><p>Destination weddings, celebrity events, luxury fashion films and large productions.</p></div></div>`, "ct-sec--white")
      + sec("win-h", `${head("Win more requests", `Seven habits of ${sq("members who get booked")}`, "", "win-h")}
<ul class="ct-list">${["Keep your wallet topped up so you can accept the moment a request arrives.", "Answer within the hour with your alarm on.", "Show full weddings, not only highlights. Customers compare portfolios.", "Set your city and budget tier correctly. Requests are matched on both.", "Say what is included: team size, edited photos, films, albums, travel and delivery time.", "Switch on CamReels if you shoot video, so reel requests reach you too.", "Put the payment schedule, cancellation terms and delivery date in writing before the shoot."].map((t) => `<li>${t}</li>`).join("")}</ul>`)
      + sec("why-h", `${head("Why join", `Why professionals join ${sq("through Camartes")}`, "", "why-h")}
${tiles([["Customers come to you", "Requests arrive from customers on Book A Shoot who already shared their date, place and budget."], ["Verified, so you stand out", "Every approved member is checked by hand, so your profile is taken seriously."], ["No commission", "You agree your price and are paid directly by the customer."], ["See before you decide", "Full request details are visible before you accept anything."]])}
<p class="ct-searches"><strong>Read more on Camartes:</strong> ${cam("/how-to-join", "How to join and get approved")} &middot; ${cam("/trust-and-verification", "Trust and verification")} &middot; ${cam("/services", "All services")} &middot; ${cam("/about-us", "About Camartes")} &middot; <a href="/how-professionals-are-verified">How we verify professionals</a></p>`, "ct-sec--white")
      + finalCta("Ready to get requests from customers?", "Registration is free and takes a few minutes. Join on Camartes and get verified this week.", `<a class="ct-btn ct-btn--big" href="${REGISTER}" target="_blank" rel="noopener">Register on Camartes ${arrow}</a>`, `<a class="ct-btn ct-btn--ghost" href="${CAM}/how-to-join" target="_blank" rel="noopener">Full setup guide</a>`)
      + `<p class="ct-fine ct-wrap">Looking to book a photographer instead? <a href="${LOGIN}">Start your booking on Book A Shoot</a> or see <a href="/how-to-book">how to book</a>. Support for professionals: write to support&#64;camartes.com.</p>`;
    page({ path_: "/join-as-a-photographer", title: "Join as a Photography Professional | Book A Shoot", desc: "Photographers, videographers and studios: join Camartes to receive Book A Shoot requests. Free to register, KYC and approval in 1 to 2 days, 0% commission.", og: "heroes/photographers", hero, body, faq, crumb: "Join as a photography professional",
      extraSchema: [{ "@type": "HowTo", name: "How to join Camartes and get Book A Shoot requests", description: "Register, verify, add services, get approved and start receiving customer requests.", step: steps.map(([n, t], i) => ({ "@type": "HowToStep", position: i + 1, name: n, text: plain(t) })) }] });
  }

  /* ======================= 2. COMPARE ======================= */
  {
    const rows = [
      ["How you start", "Send one request. Add your requirements once.", "Browse profiles and filter by yourself.", "Message or ask around, one person at a time.", "Call studios one by one."],
      ["Who responds", "Up to six handpicked, verified professionals matched to your budget.", "Whoever you contact, or whoever is listed first.", "Whoever happens to reply.", "Whoever picks up."],
      ["Verification", "Every professional is manually verified by the Camartes team: Aadhaar KYC, documents, portfolio and work reviewed by hand.", "Varies by site.", "None. You judge from a feed.", "Varies."],
      ["Your budget", "Any range. See the budget before you send, and customise it. Only professionals who fit it are matched.", "Often discussed only after you make contact.", "Negotiated later, one chat at a time.", "Negotiated on each call."],
      ["Fees to you", "Zero commission. No platform fee. No GST from us.", "Varies by site.", "None.", "None."],
      ["Your phone number", "Shared only with the professionals who accept your request.", "Often shared with every vendor you contact.", "Public or shared with each person.", "Shared with each studio."],
      ["If a professional does not reply", "Another best-match professional steps in automatically. The system keeps searching every hour until you have your best six.", "You chase, or start again.", "You chase, or start again.", "You call the next one."],
      ["Not happy with the six", "Tap Search again. The system matches the next best six.", "Start a new search.", "Start again.", "Start again."],
      ["Changing your requirements", "Edit them any time, even after you have booked.", "Re-contact each vendor.", "Re-explain to each person.", "Re-explain on every call."],
      ["Comparing portfolios", "All in one place, side by side.", "Usually yes.", "Scattered across profiles and chats.", "Not possible."],
      ["Time to a shortlist", "Minutes.", "Hours to days.", "Days.", "Days."],
      ["Payment", "Directly to the professional you choose.", "Varies by site.", "Directly.", "Directly."],
    ];
    const table = `<div class="ct-cmpwrap"><table class="ct-cmp"><caption class="ct-cmp__cap">Book A Shoot compared with the usual ways to book a photographer</caption><thead><tr><th scope="col"><span class="ct-cmp__sr">Feature</span></th><th scope="col" class="ct-cmp__us">Book A Shoot</th><th scope="col">Photographer directories and listing sites</th><th scope="col">Social media and word of mouth</th><th scope="col">Calling studios one by one</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${r[0]}</th><td class="ct-cmp__us">${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join("")}</tbody></table></div>
<p class="ct-fine">This compares how each kind of option generally works. It does not name or describe any one company, and other services differ. Check each service's own terms.</p>`;
    const faq = [
      ["How is Book A Shoot different from a photographer directory?", "A directory shows you a list and leaves the work to you. With Book A Shoot you send one request with your requirements and budget, and up to six manually verified professionals are matched to you. If someone does not respond, another best match replaces them automatically."],
      ["What if I do not like the six professionals I get?", "Tap Search again. The system automatically matches the next best six for your requirements and budget."],
      ["What if a professional rejects my request or does not reply?", "You do not need to do anything. Another professional replaces them, and the system keeps searching every hour until your best six are confirmed."],
      ["Can I change my requirements after I have booked?", "Yes. You can edit your requirements at any time, even after booking."],
      ["Do I pay Book A Shoot anything?", "No. There is no commission, no platform fee and no GST from us. You pay the professional directly."],
      ["Is it really faster than searching myself?", "You add your requirements once and are matched with the right professionals in minutes, instead of browsing profiles and chasing replies for days."],
    ];
    const hero = heroBlock({ img: "heroes/custom-event", alt: "A customer comparing photographers on a phone", hand: "Not another directory", h1: "Book A Shoot vs <em>the usual ways</em> to book", lede: "See every difference in one table: verification, budget, fees, privacy, and what happens when a photographer does not reply.",
      primary: customerCta, ghost: `<a class="ct-btn ct-btn--ghost" href="#table">See the comparison</a>` });
    const body = answer("Book A Shoot matches you with <b>up to six manually verified professionals in minutes</b> from one request. You see your budget before you send, you pay no commission or platform fee, and your number stays private. If someone does not respond, another best match steps in. If you want different options, tap Search again. You can edit your requirements any time, even after booking.")
      + sec("table", `${head("Side by side", `Every difference, ${sq("at a glance")}`, "", "cmp-h")}${table}`, "ct-sec--white")
      + sec("edge-h", `${head("Our selling points", `What you get ${sq("only here")}`, "", "edge-h")}${tiles([
        ["Matched in minutes", "Add your requirements once. The system matches you with the right professionals in minutes, not days."],
        ["Manually verified by Camartes", "Every professional is checked by hand: identity, documents, portfolio and work, then approved. Pure, handpicked quality. <a href=\"/how-professionals-are-verified\">How we verify</a>."],
        ["Your best six, handpicked", "Up to six professionals matched to your budget and requirements, not a long list to scroll."],
        ["Any budget, shown first", "See and customise your budget before you send. Essential, Signature, Elite or your own amount."],
        ["Zero commission", "No platform fee and no GST from us. Your full budget goes to the professional."],
        ["Private by default", "Your number goes only to the professionals who accept your request."],
        ["Automatic replacement", "If a professional rejects, or does not respond in an hour, another best match replaces them."],
        ["Search again", "Not happy with the six? Tap Search again and the next best six are matched automatically."],
        ["Edit any time", "Change your requirements whenever you need to, even after you have booked."],
      ])}`)
      + sec("worry-h", `${head("Nothing to chase", `You never have to ${sq("worry about replies")}`, "Book A Shoot has replenishment built in. Here is what happens behind the scenes.", "worry-h")}${flow([
        ["You send one request", "Your requirements and budget go to the best-matched verified professionals."],
        ["Someone rejects or does not respond", "There is nothing for you to do. You are not left waiting."],
        ["Another best match steps in", "The system replaces them with the next best professional for your requirements."],
        ["The search keeps going every hour", "Until your best six are confirmed, the system keeps looking for the best match, every hour."],
        ["Want other options?", "Tap Search again and the next best six are matched automatically."],
        ["Need to change something?", "Edit your requirements any time, even after booking."],
      ])}
<div class="ct-flow__cta"><a class="ct-btn" href="${LOGIN}">Start booking</a><a class="ct-btn ct-btn--ghost" href="/how-it-works">How it works</a><a class="ct-btn ct-btn--ghost" href="/why-you-can-trust-us">Why you can trust us</a></div>`, "ct-sec--peach")
      + finalCta("Skip the scrolling. Get your best six.", "Add your requirements, see your budget and be matched with verified professionals in minutes.", customerCta);
    page({ path_: "/compare", title: "Book A Shoot vs Other Ways to Book a Photographer", desc: "See how Book A Shoot differs from directories, social media and calling studios: manual verification, best six in minutes, zero commission, auto replacement.", og: "heroes/custom-event", hero, body, faq, crumb: "Compare" });
  }

  /* ======================= 3. HOW PROFESSIONALS ARE VERIFIED ======================= */
  {
    const faq = [
      ["Who verifies the photographers on Book A Shoot?", "The Camartes team. Every professional is manually verified by people, not by software alone. They check identity, documents, portfolio and work before approving a profile on Camartes."],
      ["Can anyone just sign up and start getting requests?", "No. A new account cannot receive requests until the Camartes team has reviewed and approved it. Only approved, verified members get requests."],
      ["What does the team check in a portfolio?", "They look at the actual work: the quality and consistency of the photographs and films, the services offered, the social links and whether the profile is complete and genuine."],
      ["How long does verification take?", "Usually a day or two after the professional finishes their profile, KYC and services. Incomplete profiles take longer."],
      ["Does verified mean guaranteed?", "Verification makes sure the person is real and the work is genuine and of professional standard. It is not a guarantee of any one result, so always review portfolios and confirm the scope, price and terms in writing before you pay."],
      ["What if I have a problem with a professional?", "Raise a support ticket. The Camartes team looks into it, and a professional's account can be suspended."],
    ];
    const hero = heroBlock({ img: "heroes/about", alt: "The Camartes team reviewing a photographer's portfolio", hand: "Handpicked, checked by people", h1: "How professionals are <em>verified</em>", lede: "Every photographer and videographer you meet on Book A Shoot has been manually verified and approved by the Camartes team.",
      primary: customerCta, ghost: `<a class="ct-btn ct-btn--ghost" href="#checks">See what we check</a>` });
    const body = answer(`<b>Every professional is manually verified by the ${cam("/trust-and-verification", "Camartes")} team.</b> They confirm identity through Aadhaar and DigiLocker, review documents, and check the portfolio and work by hand before approving a profile. Everyone you are matched with is purely handpicked and professional, and unapproved accounts never receive a request.`)
      + sec("checks", `${head("The checks", `Five checks before anyone ${sq("goes live")}`, "", "checks-h")}${flow([
        ["1. Identity (KYC)", "The professional verifies their Aadhaar through the government DigiLocker screen, so the Camartes team knows the person is who they say they are."],
        ["2. Documents and references", "Address proof, a recent electricity or gas bill, and two reference contacts (at least one a family member) are submitted and reviewed."],
        ["3. Portfolio and work", "The Camartes team looks through the actual portfolio, up to ten of the professional's best pictures, plus their Facebook, Instagram and YouTube links, to check the work is genuine and of professional quality."],
        ["4. Services and city", "Each service, specialty, equipment list, package and city is reviewed so the professional is matched only to requests they can really do."],
        ["5. Approval by a person", "A Camartes team member approves the profile by hand, usually within a day or two. Until then the account cannot receive any request."],
      ])}`, "ct-sec--white")
      + sec("hand-h", `${head("Purely handpicked", `Why it is ${sq("different")}`, "", "hand-h")}${tiles([
        ["Checked by people", "Real Camartes team members look at each profile. It is not an automatic sign-up."],
        ["Work is reviewed, not just documents", "The portfolio and social links are checked, so you see professionals with genuine work."],
        ["Only approved members get requests", "Unverified accounts never see your request or your details."],
        ["Professionals stay accountable", "Support tickets reach the team, and an account can be suspended if a professional does not turn up."],
      ])}`)
      + sec("you-h", `${head("What this means for you", `The professionals ${sq("you meet")}`, "", "you-h")}${tiles([
        ["Real, identified people", "Every professional has completed Aadhaar KYC."],
        ["Genuine portfolios", "You compare real work that the team has looked at."],
        ["Best six matched to you", "From this verified pool, up to six are matched to your budget and requirements in minutes."],
        ["Replaced if they do not respond", "Another verified best match steps in, and the search continues every hour until your best six are confirmed."],
      ])}
<p class="ct-searches"><strong>Read the same process from the source:</strong> ${cam("/trust-and-verification", "Camartes: trust and verification")} &middot; ${cam("/how-to-join", "Camartes: how to join and get approved")} &middot; <a href="/why-you-can-trust-us">Why you can trust us</a> &middot; <a href="/join-as-a-photographer">Join as a photography professional</a></p>`, "ct-sec--peach")
      + sec("limits-h", `${head("Good to know", `What verification does ${sq("and does not")} mean`, "", "limits-h")}<ul class="ct-list"><li>It confirms the professional is a real, identified person with genuine, professional work.</li><li>It does not guarantee any single result, price or availability. Those come from your own agreement.</li><li>Always review portfolios, confirm the scope, price and terms in writing, and pay the professional directly.</li><li>Payments made outside the platform are not covered by Camartes policies.</li></ul>`)
      + finalCta("Meet professionals you can trust.", "Add your requirements and get up to six verified, handpicked professionals in minutes.", customerCta);
    page({ path_: "/how-professionals-are-verified", title: "How Professionals Are Verified on Book A Shoot", desc: "Every photographer is manually verified by the Camartes team: Aadhaar KYC, documents, portfolio and work reviewed by hand, then approved. Purely handpicked.", og: "heroes/about", hero, body, faq, crumb: "How professionals are verified" });
  }

  /* ======================= 4. WHY YOU CAN TRUST US ======================= */
  {
    const faq = [
      ["Is Book A Shoot safe to use?", "Yes. Every professional is manually verified by the Camartes team, your phone number is shared only with professionals who accept your request, and you see your budget before you send anything."],
      ["Who is behind Book A Shoot?", "Book A Shoot is the customer booking website from Camartes (Camartes Technologies Private Limited). Professionals join and are verified on Camartes."],
      ["Do you charge customers anything?", "No. There is no commission, no platform fee and no GST from us. You pay the professional directly."],
      ["Will I get spam calls?", "No. Your number goes only to professionals who accept your request. Names, portfolios and contact details stay locked until then."],
      ["What if I am not happy with the professionals I am matched with?", "Tap Search again and the next best six are matched automatically. You can also edit your requirements at any time, even after booking."],
      ["Do you show reviews and ratings?", "We do not show made-up ratings or reviews. You judge professionals by their real portfolios, which the Camartes team has reviewed."],
    ];
    const hero = heroBlock({ img: "heroes/about", alt: "A happy customer with their photographer", hand: "Everything in one look", h1: "Why you can <em>trust</em> Book A Shoot", lede: "Verified by people, matched in minutes, zero commission, and nothing to chase. Here is every reason, at a glance.",
      primary: customerCta, ghost: `<a class="ct-btn ct-btn--ghost" href="/how-professionals-are-verified">How we verify</a>` });
    const body = answer("You can trust Book A Shoot because <b>every professional is manually verified by the Camartes team</b>, you are <b>matched with the right professionals in minutes</b>, you pay <b>zero commission</b>, your number stays private, and the system replaces anyone who does not respond and keeps searching every hour for your best six.")
      + sec("all-h", `${head("Every promise", `All our ${sq("selling points")}, at a glance`, "", "all-h")}${tiles([
        ["Manually verified", "Every professional is verified by the Camartes team: identity, documents, portfolio and work, reviewed by hand."],
        ["Aadhaar KYC", "Identity is confirmed through DigiLocker before anyone can receive a request."],
        ["Purely handpicked", "You meet approved, professional people only. Nobody signs up and appears instantly."],
        ["Matched in minutes", "Add your requirements once and be matched with the right professionals in minutes."],
        ["Your best six", "Up to six professionals matched to your budget and requirements."],
        ["Automatic replacement", "If a professional rejects or does not respond in an hour, another best match replaces them."],
        ["Searching every hour", "Until your best six are confirmed, the system keeps looking for the best match, every hour."],
        ["Search again", "Not happy with the six? One tap and the next best six are matched."],
        ["Edit any time", "Change your requirements whenever you like, even after you have booked."],
        ["See your budget first", "Any range works. See it before you send, and customise it."],
        ["Zero commission", "No platform fee, no GST from us. 100% of your budget reaches the professional."],
        ["Pay directly", "You pay your professional directly, not through us."],
        ["Private number", "Your phone number goes only to professionals who accept."],
        ["Compare real work", "Portfolios side by side, so you choose on the work, not on promises."],
        ["Chat in the app", "Requests, acceptances and chats stay on record."],
        ["Real support", "Raise a support ticket and the Camartes team looks into it."],
      ])}`, "ct-sec--white")
      + sec("proof-h", `${head("Check it yourself", `Proof you can ${sq("open and read")}`, "", "proof-h")}
<ul class="ct-list"><li><a href="/how-professionals-are-verified">How professionals are verified</a>: the five checks before anyone goes live.</li><li>${cam("/trust-and-verification", "Camartes: trust and verification")}: what protects customers and members.</li><li>${cam("/how-to-join", "Camartes: how to join and get approved")}: the approval steps every professional completes.</li><li><a href="/compare">Book A Shoot compared with the usual ways to book</a>.</li><li><a href="/how-it-works">How it works</a> and <a href="/why-choose-us">why choose us</a>.</li><li><a href="https://maps.app.goo.gl/ZPViYtUftMEbeE4N9" target="_blank" rel="noopener">Our Google Business Profile</a>, <a href="https://www.linkedin.com/company/bookashootonline/" target="_blank" rel="noopener">LinkedIn</a> and <a href="https://www.instagram.com/bookashootonline/" target="_blank" rel="noopener">Instagram</a>.</li></ul>`)
      + sec("who-h", `${head("Who is behind it", `Built by ${sq(`<a href="${CAM}/" target="_blank" rel="noopener">Camartes</a>`)}`, `Book A Shoot is the customer booking website from ${cam("/about-us", "Camartes")} (Camartes Technologies Private Limited). Customers book here. Professionals join and are verified on Camartes. Read <a href="/about">about us</a> or <a href="/join-as-a-photographer">how professionals join</a>.`, "who-h")}<div class="ct-btnrow"><a class="ct-btn" href="${CAM}/" target="_blank" rel="noopener">Visit Camartes ${arrow}</a><a class="ct-btn ct-btn--ghost" href="${CAM}/trust-and-verification" target="_blank" rel="noopener">Camartes trust and verification</a><a class="ct-btn ct-btn--ghost" href="${CAM}/jobs" target="_blank" rel="noopener">Careers at Camartes</a></div>`, "ct-sec--peach")
      + sec("one-h", `${head("One more thing", `You are ${sq("never stuck")}`, "Reject, no reply, not your style? The system keeps going so you do not have to.", "one-h")}${flow([["Add your requirements", "Once, in a couple of minutes."], ["Get matched in minutes", "Up to six verified professionals that fit your budget."], ["Someone does not respond?", "Another best match steps in automatically."], ["Still searching every hour", "Until your best six are confirmed."], ["Want other options?", "Tap Search again."], ["Need to change something?", "Edit your requirements any time, even after booking."]])}`)
      + finalCta("Book with confidence.", "Share your requirements and budget, and meet verified professionals in minutes. Zero commission.", customerCta);
    page({ path_: "/why-you-can-trust-us", title: "Why You Can Trust Book A Shoot | Every Promise", desc: "Manually verified professionals, best six matched in minutes, zero commission, private number, auto replacement and Search again. Every promise at a glance.", og: "heroes/about", hero, body, faq, crumb: "Why you can trust us" });
  }
  return { made };
};
