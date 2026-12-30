import crypto from 'crypto';

/*
  Unsubscribe endpoint for Book A Shoot emails.
  - Every email carries a personal, signed link:  /unsubscribe?e=<email>&t=<token>
    token = first 32 hex chars of HMAC-SHA256(lower-case email, UNSUBSCRIBE_SECRET). It cannot be guessed or forged.
  - POST {email, token}      -> unsubscribes (also accepts one-click POSTs from mail apps: List-Unsubscribe=One-Click)
  - POST {email}  (no token) -> emails that address a signed link, so nobody can unsubscribe someone else
  - GET  ?e=&t=              -> checks the link (the page asks for one click before anything changes)
  Env: UNSUBSCRIBE_SECRET (required), RESEND_API_KEY (required for mail), RESEND_AUDIENCE_ID (optional, marks the contact unsubscribed in Resend).
*/
const SITE = 'https://www.bookashoot.online';
const TEAM = 'info@bookashoot.online';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const validEmail = (e) => /^[^\s@<>"']{1,64}@[^\s@<>"']{1,255}\.[A-Za-z]{2,}$/.test(e) && e.length <= 254;

const sign = (email, secret) => crypto.createHmac('sha256', secret).update(email.toLowerCase()).digest('hex').slice(0, 32);
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

async function sendMail(key, { to, subject, html }) {
  const body = { from: 'Book A Shoot <hello@camartes.com>', to: [to], subject, html };
  let r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, from: 'Book A Shoot <onboarding@resend.dev>' }) });
  return r.ok;
}

async function suppress(key, audience, email) {
  if (!audience) return false;
  const h = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const url = `https://api.resend.com/audiences/${encodeURIComponent(audience)}/contacts/${encodeURIComponent(email)}`;
  let r = await fetch(url, { method: 'PATCH', headers: h, body: JSON.stringify({ unsubscribed: true }) });
  if (r.status === 404) r = await fetch(`https://api.resend.com/audiences/${encodeURIComponent(audience)}/contacts`, { method: 'POST', headers: h, body: JSON.stringify({ email, unsubscribed: true }) });
  return r.ok;
}

const shell = (inner) => `<div style="font-family:Arial,Helvetica,sans-serif;background:#FFF7ED;padding:24px"><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #EDE4D8;border-radius:16px;overflow:hidden"><div style="background:#111827;padding:18px 24px;color:#fff;font-weight:700;font-size:18px">Book A Shoot</div><div style="padding:24px;color:#111827;line-height:1.6;font-size:15px">${inner}</div><div style="padding:14px 24px;background:#FFF7ED;color:#6B7280;font-size:12px">Book A Shoot, a Camartes Photography Ecosystem company. ${SITE.replace('https://', '')}</div></div></div>`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const secret = process.env.UNSUBSCRIBE_SECRET || '';
  const key = process.env.RESEND_API_KEY || process.env.EXPO_PUBLIC_RESEND_API_KEY || '';
  const audience = process.env.RESEND_AUDIENCE_ID || '';
  const q = req.query || {};
  const b = typeof req.body === 'object' && req.body ? req.body : {};
  const email = String(b.email || b.e || q.e || '').trim().toLowerCase();
  const token = String(b.token || b.t || q.t || '').trim();

  if (!secret) return res.status(503).json({ ok: false, error: 'Unsubscribe is not configured yet. Please email ' + TEAM + '.' });
  if (!validEmail(email)) return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });

  if (req.method === 'GET') {
    return token && same(token, sign(email, secret)) ? res.status(200).json({ ok: true }) : res.status(400).json({ ok: false, error: 'This link is not valid. Request a fresh one below.' });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  if (!token) {
    // ask for a signed link by email: only the owner of the inbox can complete it
    if (!key) return res.status(503).json({ ok: false, error: 'Email is not configured yet. Please write to ' + TEAM + '.' });
    const link = `${SITE}/unsubscribe?e=${encodeURIComponent(email)}&t=${sign(email, secret)}`;
    await sendMail(key, { to: email, subject: 'Confirm: stop Book A Shoot emails', html: shell(`<h2 style="margin:0 0 10px">Confirm your unsubscribe</h2><p>We received a request to stop promotional emails to <b>${esc(email)}</b>. If it was you, confirm below. If not, ignore this email and nothing changes.</p><p><a href="${link}" style="display:inline-block;background:#FF6B35;color:#111827;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px">Confirm unsubscribe</a></p><p style="color:#6B7280;font-size:13px">Booking and service emails about your own shoots will still reach you.</p>`) });
    // same answer whether or not the address is on any list, so the form cannot be used to probe who is subscribed
    return res.status(200).json({ ok: true, mode: 'link-sent' });
  }

  if (!same(token, sign(email, secret))) return res.status(400).json({ ok: false, error: 'This link is not valid or has expired. Request a fresh one.' });

  let listed = false;
  try { if (key) listed = await suppress(key, audience, email); } catch (e) { listed = false; }
  if (key) {
    const reason = String(b.reason || '').slice(0, 300);
    const when = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    try {
      await sendMail(key, { to: email, subject: 'You have been unsubscribed from Book A Shoot emails', html: shell(`<h2 style="margin:0 0 10px">You are unsubscribed</h2><p><b>${esc(email)}</b> will no longer receive promotional emails from Book A Shoot.</p><p>Emails about your own bookings, such as confirmations and account notices, are separate and will still arrive.</p><p>Changed your mind? Log in to the app and tick the updates option, or write to ${TEAM}.</p>`) });
      await sendMail(key, { to: TEAM, subject: `Unsubscribe: ${email}`, html: shell(`<p><b>${esc(email)}</b> unsubscribed at ${esc(when)} IST.</p><p>Resend audience updated: <b>${listed ? 'yes' : 'no (add to suppression list manually)'}</b></p>${reason ? `<p>Reason: ${esc(reason)}</p>` : ''}`) });
    } catch (e) { /* the unsubscribe itself is already recorded */ }
  }
  return res.status(200).json({ ok: true, mode: 'unsubscribed', suppressed: listed });
}
