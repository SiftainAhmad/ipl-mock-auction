// Usage analytics, collected first-party and anonymously: no names, no accounts, no full IP
// addresses, no third-party scripts or cookies. The dashboard comes later; for now the admin
// can download everything as CSV.
//
// One row per event. Types:
//   visit     a page was opened (page, referrer, utm_* campaign tags, time zone, language, screen)
//   auction   an auction was created
//   join      someone joined an auction (name = host | team | screen)
//   presence  one live connection ended; ms = how long it was open (time spent in an auction)
//   action    a successful action in an auction (name = bid, start, finish, accel, xi.lock, …)

const DEVICE = /^[a-f0-9-]{8,40}$/i;

export const COLUMNS = [
  'at',
  'type',
  'name',
  'device',
  'session',
  'role',
  'ms',
  'net',
  'tz',
  'lang',
  'ua',
  'ref',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'page',
  'screen',
];

const text = (v, max = 120) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
export const deviceOf = (v) => (typeof v === 'string' && DEVICE.test(v) ? v.toLowerCase() : null);

// Keeps the network, drops the household: 203.0.113.57 → 203.0.113.0, and an IPv6 address to its
// first three groups. Enough to place a visitor in a city later, not to point at one home.
export function anonymizeIp(ip) {
  if (!ip) return null;
  const v4 = /(\d+)\.(\d+)\.(\d+)\.\d+$/.exec(ip);
  if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.0`;
  const groups = ip.split(':').filter(Boolean);
  return groups.length >= 3 ? `${groups.slice(0, 3).join(':')}::` : null;
}

// Browsers can ask not to be tracked ("Do Not Track", or the newer Global Privacy Control).
export const optedOut = (headers = {}) => headers.dnt === '1' || headers['sec-gpc'] === '1';

// Only the host part of a referrer, e.g. "l.instagram.com"; paths can carry private details.
function refHost(v) {
  try {
    return text(new URL(v).host, 80);
  } catch {
    return null;
  }
}

export function visitRow(body = {}, { ip, ua }) {
  const utm = body.utm && typeof body.utm === 'object' ? body.utm : {};
  return {
    type: 'visit',
    device: deviceOf(body.device),
    page: text(body.page, 20),
    ref: refHost(body.ref),
    utm_source: text(utm.source, 60),
    utm_medium: text(utm.medium, 60),
    utm_campaign: text(utm.campaign, 80),
    tz: text(body.tz, 50),
    lang: text(body.lang, 20),
    screen: text(body.screen, 20),
    net: anonymizeIp(ip),
    ua: text(ua, 300),
  };
}

export function toCsv(rows) {
  const cell = (v) => {
    if (v === null || v === undefined) return '';
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // a spreadsheet must not run it as a formula
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [COLUMNS.join(',')];
  for (const r of rows) lines.push(COLUMNS.map((c) => cell(c === 'at' ? new Date(r.at).toISOString() : r[c])).join(','));
  return lines.join('\n') + '\n';
}
