# Builds marketing-site/why-choose-us.html from the how-it-works.html shell (nav, footer, head tags).
import re, json, html
root = "marketing-site/"
s = open(root + "how-it-works.html", encoding="utf8").read()
URL = "https://bookashoot.online/why-choose-us"
TITLE = "Why Choose Book A Shoot | Zero Commission, Private"
DESC = "Enter your shoot once, pick a budget, keep your number private and pay your photographer directly. Zero commission. See why people book here."
LOGIN = "https://www.bookashoot.online/login"
arrow = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'

cards = [
 ("Tell us once. Never repeat yourself.", "Add your event, date, location and requirements one time. Photographers read the whole brief before they say yes, so you never explain the same thing to ten different people.", "No more copy-pasting your story on WhatsApp"),
 ("Budget you can actually see", "Your requirements turn into three clear tiers: Essential, Signature and Elite. Not sure? Type in your own budget instead. Change a requirement and watch the numbers move.", "No more guessing what things should cost"),
 ("Your phone number stays private", "Your contact details do not go to everyone. Only photographers who read your request and accept it can reach you. That means no flood of calls from strangers.", "No spam calls. No unknown numbers."),
 ("Handpicked and KYC-verified", "Every photographer is verified on Camartes, and we pick the best matches for your shoot. You are not choosing from a random pile of profiles.", "No more gambling on strangers"),
 ("Zero commission. Pay them directly.", "Book A Shoot charges you nothing: no commission, no platform fee, no GST from us. Your full budget goes straight to your photographer, outside the app.", "No middleman cut on your money"),
 ("Book from anywhere, in any city", "Hire from your event city, a specific area, or a team that travels from another city. You decide where your photographers come from. You are not limited to one place.", "No being stuck with whoever is nearby"),
 ("We find the best six for you", "Our system matches your preferences and sends your request to the best six. You do not scroll through hundreds of profiles or compare endless pages.", "No more scrolling for hours"),
 ("No bargaining, ever", "Photographers see your requirements and budget before they accept, and only accept if they are comfortable. So the deal is settled on honest terms, not haggling.", "No awkward price negotiations"),
 ("Only the profiles that matter", "You see photographers who have already read your brief and said yes. Nobody else lands in your inbox, and your phone does not ring for nothing.", "No unnecessary profiles. No unnecessary calls."),
 ("Fast answers, one hour", "Photographers respond within one hour during our 9 AM to 9 PM window. If someone declines or stays silent, the next best steps in automatically.", "No waiting on replies that never come"),
 ("Compare, chat and confirm", "When photographers accept, their name, portfolio and social links unlock. Chat in the app, compare them, and confirm the one you like.", "You stay in control of the final call"),
 ("Free to send, nothing at risk", "Sending your request costs nothing. If you are not happy with the replies, you can search again and your request stays saved for 24 hours.", "No payment to try it"),
]
card_html = "".join(f'<div class="ct-solve__c"><h3>{html.escape(h)}</h3><p>{html.escape(p)}</p><p><strong>{html.escape(n)}</strong></p></div>' for h, p, n in cards)

faq = [
 ("Is Book A Shoot really free to use?", "Yes. Book A Shoot takes zero commission, no platform fee and no GST. You pay your photographer their full amount directly, outside the app."),
 ("Who can see my phone number?", "Only photographers who read your request and accept it. Your details are not handed to everyone, so you do not get a stream of unwanted calls."),
 ("How are the photographers chosen?", "Photographers are KYC-verified on Camartes. Your request goes to up to six that match your budget and location preferences, and whoever is interested accepts."),
 ("Can I hire a photographer from another city?", "Yes. In the location step you can choose your event city, a specific area, or another city whose team travels to your event."),
 ("Do I have to bargain over the price?", "No. Photographers see your requirements and budget before accepting and only accept if they are comfortable, so there is nothing to haggle over."),
 ("What if I do not like the photographers who accept?", "You can search again, and your request stays saved for 24 hours. Photographers who decline or do not reply within an hour are replaced automatically."),
]
faq_html = "".join(f"<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>" for q, a in faq)

chips = "".join(f'<a class="ct-chip" href="{h}">{t}</a>' for t, h in [
 ("How it works", "/how-it-works"), ("How to book", "/how-to-book"), ("How to choose the best photographer", "/how-to-select-the-best-photographer"),
 ("Photographers near me", "/photographers-near-me"), ("All cities", "/photographers/locations"), ("Wedding photography", "/wedding-photography"),
 ("CamReels", "/camreels"), ("About Camartes", "https://camartes.com/")])

hero = f'''<main id="main" class="ct"><section class="ct-hero"><img class="ct-hero__img" style="object-position:center 30%" src="/assets/img/opt/weddings/w11-960w.webp" srcset="/assets/img/opt/weddings/w11-360w.webp 360w, /assets/img/opt/weddings/w11-720w.webp 720w, /assets/img/opt/weddings/w11-1440w.webp 1440w" sizes="100vw" alt="A wedding team with lights and cameras covering a couple on stage" fetchpriority="high" decoding="async" width="1672" height="941"><div class="ct-wrap"><span class="ct-hand">Hiring a photographer, made easy</span><h1>Why choose Book A Shoot? <em>Because it should not feel like a second job.</em></h1><p class="ct-hero__lede">Tell us your shoot once. Pick a budget you can see. We find the best six verified photographers, keep your number private, and charge you nothing. You pay your photographer directly.</p><div class="ct-hero__row"><a class="ct-btn ct-btn--big" href="{LOGIN}">Start booking, it is free {arrow}</a><a class="ct-btn ct-btn--ghost" href="#reasons">See all 12 reasons</a></div><div class="ct-stickers"><span class="ct-sticker">0% commission</span><span class="ct-sticker">Your number stays private</span><span class="ct-sticker">Best six, handpicked</span><span class="ct-sticker">Book in any city</span></div></div></section><nav class="ct-crumbs ct-wrap" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Why choose us</span></nav>
<section class="ct-promise" aria-label="Our promise"><div class="ct-wrap"><p>No commission. No spam calls. No bargaining. <b>Just the best six photographers for your budget.</b></p></div></section>
<section class="ct-sec" id="story"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Sound familiar?</span><h2>Finding a photographer is usually exhausting</h2></div><p class="ct-lead">You search for hours. You send the same details to ten studios. Some never reply, some call you again and again, and every one of them wants to negotiate. Then you wonder whether the price was fair and whether you chose well. <b>Book A Shoot was built to take all of that away.</b> You describe your shoot once, and we do the searching, the matching and the shortlisting for you.</p></div></section>
<section class="ct-sec ct-sec--white" id="reasons"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">12 reasons</span><h2>Why people book their photographer here</h2></div><div class="ct-solve">{card_html}</div></div></section>
<section class="ct-sec ct-sec--peach" id="privacy"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Your privacy matters</span><h2>Your number goes only to photographers who say yes</h2></div><p class="ct-lead">On most directories, your phone number is shared with everyone you tap on, and sometimes with people you never contacted. Here it is different. Your request is read first. Only the photographers who read it, are comfortable with your requirements and accept it can reach you. <b>You get calls from people who have already agreed to your plan, not from everyone.</b></p></div></section>
<section class="ct-sec" id="compare"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Side by side</span><h2>The usual way, or the Book A Shoot way</h2></div><div class="ct-vs"><div class="ct-vs__them"><h3>The usual way</h3><ul><li><span class="ct-x">&times;</span>Scroll through endless profiles</li><li><span class="ct-x">&times;</span>Explain your shoot again and again</li><li><span class="ct-x">&times;</span>Bargain over every rupee</li><li><span class="ct-x">&times;</span>Your number shared with everyone</li><li><span class="ct-x">&times;</span>Commission and fees added to the price</li><li><span class="ct-x">&times;</span>Limited to photographers in one place</li></ul></div><div class="ct-vs__us"><h3>The Book A Shoot way</h3><ul><li><span class="ct-ok">&#10003;</span>The best six find you</li><li><span class="ct-ok">&#10003;</span>Tell us once, that is all</li><li><span class="ct-ok">&#10003;</span>Honest budget, no haggling</li><li><span class="ct-ok">&#10003;</span>Number shared only after acceptance</li><li><span class="ct-ok">&#10003;</span>Zero commission, full budget to your photographer</li><li><span class="ct-ok">&#10003;</span>Hire from any city you choose</li></ul></div></div></div></section>
<section class="ct-nofee" aria-labelledby="nf-h"><div class="ct-wrap"><div class="ct-nofee__box"><div><span class="ct-hand">Our biggest promise</span><h2 id="nf-h">Zero commission. Your full budget goes to your photographer.</h2><p>We do not take a cut from you or from your photographer, and we do not add a platform fee or GST. You pay the photographer directly, outside the app. We only help you search, and we hand you the best verified photographers from <a href="https://camartes.com/" rel="noopener">Camartes</a>.</p></div><ul><li><span class="ct-ok">&#10003;</span>0% commission to Book A Shoot</li><li><span class="ct-ok">&#10003;</span>100% of your budget reaches the photographer</li><li><span class="ct-ok">&#10003;</span>You pay them directly, not in the app</li></ul><a class="ct-btn" href="/how-it-works">See how it works</a></div></div></section>
<section class="ct-sec ct-sec--white"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Keep exploring</span><h2>Learn more before you book</h2></div><div class="ct-chips">{chips}</div></div></section>
<section class="ct-sec ct-sec--peach" aria-labelledby="fq-h"><div class="ct-wrap"><div class="ct-head"><span class="ct-hand">Good questions</span><h2 id="fq-h">Quick answers</h2></div><div class="ct-faq">{faq_html}</div></div></section>
<section class="ct-final"><div class="ct-wrap"><span class="ct-hand">Ready when you are</span><h2>Tell us once. We&rsquo;ll bring the best six.</h2><p>It takes a few minutes, it is free to send, and your number stays private.</p><a class="ct-btn ct-btn--big" href="{LOGIN}">Start booking {arrow}</a></div></section><div class="ct-sticky"><a class="ct-btn" href="{LOGIN}">Start booking {arrow}</a></div></main>
'''
s = re.sub(r"<main id=\"main\".*?</main>", lambda m: hero.strip(), s, count=1, flags=re.S)
s = s.replace("https://bookashoot.online/how-it-works", URL)
s = re.sub(r"<title>.*?</title>", f"<title>{TITLE}</title>", s, count=1)
for pat in [r'(<meta name="description" content=")[^"]*(")', r'(<meta property="og:description" content=")[^"]*(")', r'(<meta name="twitter:description" content=")[^"]*(")']:
    s = re.sub(pat, lambda m: m.group(1) + html.escape(DESC) + m.group(2), s, count=1)
for pat in [r'(<meta property="og:title" content=")[^"]*(")', r'(<meta name="twitter:title" content=")[^"]*(")']:
    s = re.sub(pat, lambda m: m.group(1) + html.escape(TITLE) + m.group(2), s, count=1)
s = s.replace("/assets/img/weddings/w12.jpg", "/assets/img/weddings/w11.jpg")
s = re.sub(r'(<meta property="og:image:alt" content=")[^"]*(")', lambda m: m.group(1) + "A wedding team with lights and cameras covering a couple on stage" + m.group(2), s, count=1)
schema = {"@context": "https://schema.org", "@graph": [
 {"@type": "WebPage", "@id": URL + "#webpage", "url": URL, "name": TITLE, "description": DESC, "inLanguage": "en-IN", "isPartOf": {"@id": "https://bookashoot.online/#website"}, "publisher": {"@id": "https://bookashoot.online/#organization"}},
 {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Home", "item": "https://bookashoot.online/"}, {"@type": "ListItem", "position": 2, "name": "Why choose us", "item": URL}]},
 {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}]}
s = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: '<script type="application/ld+json">' + json.dumps(schema, ensure_ascii=False) + "</script>", s, count=1, flags=re.S)
open(root + "why-choose-us.html", "w", encoding="utf8").write(s)
print("ok", len(TITLE), len(DESC))
