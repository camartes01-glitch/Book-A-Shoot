/* Builds the state borders drawn on the India map (marketing-site/assets/data/india-states.json).
   Input: DataMeet community maps, states GeoJSON (CC BY 4.0), passed as the first argument. Treated as data only.
   Same projection as marketing-site/assets/js/cities-map.js. Run: node scripts/build-india-states.js path/to/states.geojson */
const fs = require("fs");
const path = require("path");
const src = process.argv[2];
if (!src) throw new Error("Pass the states GeoJSON path as the first argument.");
const G = JSON.parse(fs.readFileSync(src, "utf8"));
const LOC = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "locations.json"), "utf8"));
const slugOf = (n) => String(n).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const ALIAS = { "Andaman & Nicobar Island": "Andaman and Nicobar Islands", "Jammu & Kashmir": "Jammu and Kashmir", "NCT of Delhi": "Delhi", "Dadara & Nagar Havelli": "Dadra and Nagar Haveli and Daman and Diu", "Daman & Diu": "Dadra and Nagar Haveli and Daman and Diu", "Arunanchal Pradesh": "Arunachal Pradesh", Orissa: "Odisha", Uttaranchal: "Uttarakhand", Pondicherry: "Puducherry" };
const known = new Map(LOC.states.map((s) => [slugOf(s.name), s]));
const proj = ([lon, lat]) => [(lon - 68.1624) * 20.524769, (37.0976 - lat) * 22.136676];
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// A ring starts and ends at the same point, so split it at the farthest point and simplify each half.
function simplifyRing(r, tol) {
  let far = 0, fd = -1;
  for (let i = 1; i < r.length - 1; i++) { const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > fd) { fd = d; far = i; } }
  if (far === 0) return r;
  const a = dp(r.slice(0, far + 1), tol), b = dp(r.slice(far), tol);
  return a.concat(b.slice(1));
}
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + (p[0] * q[1] - q[0] * p[1]); }, 0) / 2);
const out = [];
for (const f of G.features) {
  const raw = f.properties.ST_NM;
  const name = ALIAS[raw] || raw;
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  let d = "";
  for (const poly of polys) {
    for (const ring of poly.slice(0, 1)) {
      const pts = simplifyRing(ring.map(proj), 0.75);
      if (pts.length < 4 || area(pts) < 1.2) continue;
      d += "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
    }
  }
  if (!d) continue;
  const known1 = known.get(slugOf(name));
  out.push({ n: known1 ? known1.name : name, s: known1 ? known1.slug : null, d });
}
fs.mkdirSync(path.join(__dirname, "..", "marketing-site", "assets", "data"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "..", "marketing-site", "assets", "data", "india-states.json"), JSON.stringify(out));
const size = fs.statSync(path.join(__dirname, "..", "marketing-site", "assets", "data", "india-states.json")).size;
console.log(`india-states: ${out.length} states and territories, ${Math.round(size / 1024)} KB. Unlinked: ${out.filter((o) => !o.s).map((o) => o.n).join(", ") || "none"}`);
