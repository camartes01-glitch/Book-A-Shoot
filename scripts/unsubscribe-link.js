/* Prints a personal unsubscribe link and the List-Unsubscribe headers for one email address.
   Usage: UNSUBSCRIBE_SECRET=... node scripts/unsubscribe-link.js someone@example.com
   Merge-tag use: in your mailer, build  https://www.bookashoot.online/unsubscribe?e={{email}}&t={{token}}  with token = the first 32 hex chars of HMAC-SHA256(lower-case email, secret). */
const crypto = require("crypto");
const secret = process.env.UNSUBSCRIBE_SECRET;
const email = (process.argv[2] || "").trim().toLowerCase();
if (!secret || !email) { console.error("Set UNSUBSCRIBE_SECRET and pass an email address."); process.exit(1); }
const t = crypto.createHmac("sha256", secret).update(email).digest("hex").slice(0, 32);
const url = `https://www.bookashoot.online/unsubscribe?e=${encodeURIComponent(email)}&t=${t}`;
console.log(url);
const api = `https://www.bookashoot.online/api/unsubscribe?e=${encodeURIComponent(email)}&t=${t}`;
console.log(`List-Unsubscribe: <${api}>, <mailto:info@bookashoot.online?subject=unsubscribe>`);
console.log("List-Unsubscribe-Post: List-Unsubscribe=One-Click");
