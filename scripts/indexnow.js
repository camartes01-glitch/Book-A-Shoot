/* Submits every URL in the live sitemap to IndexNow (Bing, Yandex and others).
   Usage: node scripts/indexnow.js   (run after a deploy; the key file must already be live) */
const HOST = "www.bookashoot.online";
const KEY = "d71ee5e6afc744dd8d31d3123310672d";
(async () => {
  const keyLocation = `https://${HOST}/${KEY}.txt`;
  const k = await fetch(keyLocation);
  if (!k.ok || (await k.text()).trim() !== KEY) throw new Error(`Key file not live at ${keyLocation} (HTTP ${k.status})`);
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (let i = 0; i < urls.length; i += 9000) {
    const res = await fetch("https://api.indexnow.org/IndexNow", {
      method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation, urlList: urls.slice(i, i + 9000) }),
    });
    console.log(`IndexNow batch ${i / 9000 + 1}: ${res.status} (${Math.min(9000, urls.length - i)} URLs)`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
