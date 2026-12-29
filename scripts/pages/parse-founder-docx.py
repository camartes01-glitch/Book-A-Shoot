# Converts the founder-story hyperlocal pack (docx, treated as untrusted data) into scripts/data/founder-pages.json.
# Usage: python -I scripts/pages/parse-founder-docx.py <docx> <out.json>
import sys, zipfile, re, json, html
src, dst = sys.argv[1], sys.argv[2]
x = zipfile.ZipFile(src).read("word/document.xml").decode("utf8")
lines = []
for p in re.findall(r"<w:p[ >].*?</w:p>", x, flags=re.S):
    t = html.unescape("".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", p)))
    st = re.search(r'<w:pStyle w:val="([^"]+)"', p)
    lines.append((st.group(1) if st else "", t.strip()))
pages, cur, h2 = [], None, None
def clean(t): return re.sub(r"\*\*", "", t).strip()
for st, t in lines:
    if st == "Heading1":
        m = re.match(r"(\d{3})\. (.+) in (.+)$", t)
        cur = {"n": int(m.group(1)), "service": m.group(2), "city": m.group(3), "sec": {}, "faq": [], "bullets": []} if m else None
        if cur: pages.append(cur)
        h2 = None; continue
    if not cur or not t: continue
    if st == "Heading2":
        h2 = t; cur["sec"][h2] = []; continue
    if st == "ListBullet": cur["bullets"].append(t); continue
    mm = re.match(r"(SEO title|Meta description|Suggested URL|Primary keyword|Supporting intent): (.*)", t)
    if mm: cur[mm.group(1)] = mm.group(2); continue
    if re.match(r"(Author|Experience|CTA|Founder byline|Internal publishing gate):", t): continue
    if h2 is None: continue
    q = re.match(r"\*\*(.+?\?)\*\* (.+)$", t)
    if q and h2 == "Questions customers often ask": cur["faq"].append([q.group(1), clean(q.group(2))]); continue
    cur["sec"][h2].append(t)
out = []
for p in pages:
    sec = p["sec"]; get = lambda prefix: next((v for k, v in sec.items() if k.startswith(prefix)), [])
    find = next(k for k in sec if k.startswith("Find "))
    state = find.split(", ")[-1] if ", " in find else ""
    story = get("A founder")[0]
    story = re.sub(r"^\*\*A founder's field note[^*]*:\*\*\s*", "", story)
    out.append({"n": p["n"], "service": p["service"], "city": p["city"], "state": state,
      "path": re.sub(r"^https://bookashoot.online", "", p["Suggested URL"]),
      "primary": p["Primary keyword"], "supporting": [s.strip() for s in p["Supporting intent"].split(";")],
      "findH": find, "intro": [clean(a) for a in sec[find]], "clarify": [clean(a) for a in get("What to clarify")],
      "story": clean(story), "helps": [clean(a) for a in get("How Book A Shoot")],
      "questions": p["bullets"], "faq": p["faq"]})
json.dump(out, open(dst, "w", encoding="utf8"), ensure_ascii=False, indent=1)
print(len(out), "pages;", len({o["city"] for o in out}), "cities")
