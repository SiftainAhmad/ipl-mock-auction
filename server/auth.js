// Small security helpers: constant-time comparison, signed admin tokens and a rate limiter.
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';

// Compares two secrets in constant time, so the response time does not reveal how many
// leading characters were right. Hashing first makes both sides the same length.
export function sameSecret(a, b) {
  const h = (x) =>
    createHash('sha256')
      .update(String(x ?? ''))
      .digest();
  return String(a ?? '') !== '' && timingSafeEqual(h(a), h(b));
}

// Admin tokens are signed, not stored: "expiry.signature", where signature = HMAC(ADMIN_KEY, expiry).
// Changing ADMIN_KEY on the server therefore logs every admin out at once.
const ADMIN_TTL = 30 * 24 * 3600 * 1000;
const sign = (key, exp) => createHmac('sha256', key).update(`admin.${exp}`).digest('base64url');

export function issueAdminToken(key, now = Date.now()) {
  const exp = now + ADMIN_TTL;
  return `${exp}.${sign(key, exp)}`;
}

export function verifyAdminToken(key, token, now = Date.now()) {
  if (!key || typeof token !== 'string') return false;
  const [exp, sig] = token.split('.');
  if (!/^\d+$/.test(exp || '') || Number(exp) < now) return false;
  return sameSecret(sig, sign(key, exp));
}

// Fixed-window counter per key (usually an IP). Old entries are swept so memory stays small.
export function rateLimiter({ limit, windowMs }) {
  const hits = new Map();
  const sweep = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, list] of hits) if (!list.some((t) => t > cutoff)) hits.delete(k);
  }, windowMs);
  sweep.unref();
  return {
    blocked: (k) => (hits.get(k) || []).filter((t) => Date.now() - t < windowMs).length >= limit,
    hit: (k) => hits.set(k, [...(hits.get(k) || []).filter((t) => Date.now() - t < windowMs), Date.now()]),
    stop: () => clearInterval(sweep),
  };
}
