# BookaShoot keyword map (no search volumes yet)

Volumes and difficulty are not included: check each row in Google Keyword Planner and Search Console, then add what you find.
One main keyword per page. Spellings used as natural variants only: Bangalore/Bengaluru, Vizag/Visakhapatnam, Bezawada/Vijayawada.

| Page | Main keyword | Variants | Intent |
|---|---|---|---|
| / | book a photographer online | hire a photographer, photographer booking app, verified photographers | Hire |
| /photographers/{city} | best photographers in {city} | photographers near me, photographer in {city} | Local hire |
| /photographers/wedding/{city} | best wedding photographer in {city} | top wedding photographers {city}, candid wedding photographer | Compare |
| /photographers/wedding/{city}/{area} | wedding photographer {area} | wedding photography {area} {city} | Local hire |
| /videographers/{city} | top videographers in {city} | videographer near me, wedding videographer {city}, cameraman for function | Hire |
| /wedding-cinematography | wedding cinematography | cinematic wedding video, wedding film | Hire |
| /pre-wedding-photography, /photographers/pre-wedding/{city} | pre wedding shoot in {city} | pre wedding photoshoot, pre wedding video | Hire |
| /maternity-photography, /photographers/maternity/{city} | maternity photoshoot in {city} | pregnancy shoot, baby bump shoot | Hire |
| /newborn-photography | newborn photographer | baby photoshoot, baby photographer | Hire |
| /birthday-photography, /photographers/birthday/{city} | birthday photographer in {city} | first birthday photoshoot, kids photoshoot | Hire |
| /services/pooja, /photographers/pooja/{city} | pooja photographer | puja videography, Ganesh pooja photography, Lakshmi pooja photographer | Hire |
| /services/housewarming, /photographers/housewarming/{city} | housewarming photographer | gruhapravesam videographer, griha pravesh photographer | Hire |
| /corporate-event-photography, /photographers/corporate/{city} | corporate event photographer in {city} | conference photographer, brand event photography | Hire (business) |
| /product-photography, /photographers/product/{city} | product photographer in {city} | ecommerce product photography, catalogue shoot | Hire (business) |
| /camreels | reel videographer | hire reel videographer, DSLR reel shoot, reels shot on camera | Hire |
| /camreels/{city} | reel maker in {city} | reel maker near me, Instagram reels videographer | Hire |
| /camreels/influencers, /vloggers, /content-creators | videographer for influencers | vlogger cameraman, YouTube Shorts videographer, monthly reel package | Hire |
| /camreels/brand, /camreels/product, /camreels/advertisements | business reels | product reels, ad reels, reels for marketing agencies | Hire (business) |
| /book-all-wedding-events | book all wedding events photographer | engagement, haldi, mehendi, sangeet, reception in one request | Hire |
| /guides/* | how-to and cost-factor topics | shot lists, how to brief a reel, what affects the cost (no prices) | Research |

## Coverage check (December 2026)
- "near me": now in city hub, wedding, videographer and CamReels descriptions (was 1 page).
- "reel maker": now in the CamReels city descriptions (was 0 pages).
- "cameraman" and Telugu terms (pelli photographer, seemantham, annaprasana, upanayanam): still thin. Add them only where a page has real content for them.
- Not yet built (needs real local content): engagement/haldi/sangeet/reception per focus city, brand-event/advertising/fashion/food/real-estate per focus city, `/for/{audience}` pages, `/how-it-works`, `/drone`, `/live-streaming`, `/led-wall`, `/albums`, cost-factor guides.

## Pan-India location framework (two keyword PDFs, 29 Dec 2026)

Source data lives in `scripts/data/locations.json` (parsed from the PDFs and checked phrase by phrase against their text):
36 states and union territories, 18 priority cities, 500 cities and towns, and the 20 phrases below, applied to every one of them.

1. Best photographer near me
2. Photographer near me
3. Affordable photographer near me
4. Photographer under budget
5. Best photographer in {place}
6. Top 10 photographers in {place}
7. Wedding photographer near me
8. Best wedding photographer in {place}
9. Affordable wedding photographer in {place}
10. Candid wedding photographer in {place}
11. Pre-wedding shoot photographer in {place}
12. Engagement photographer in {place}
13. Birthday party photographer in {place}
14. Maternity photographer in {place}
15. Baby and newborn photographer in {place}
16. Traditional photographer in {place}
17. Videographer near me
18. Wedding videographer in {place}
19. Photography and videography packages in {place}
20. Book a photographer online in {place}

Where they live (built by `scripts/generate-city-pages.js`):
- `/photographers/state/{state}`: one page per state and union territory
- `/photographers/{place}`: one page per city and town (existing city pages get the same block)
- `/photographers/locations`: index of everything, linked from the map section
Every page shows all 20 phrases as headings with an answer under each ("Find the best photographer in {place}: every way to book").
Places with no verified photographers yet are labelled honestly and offer the "another city" option instead of fake cards.
The PDF itself recommends validating demand and supply before publishing village or panchayat pages; none were created.
