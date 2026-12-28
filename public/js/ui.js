import { html, useState, useEffect, useRef } from '/vendor/htm.js';

export const money = (l) => (l >= 100 ? `₹${+(l / 100).toFixed(2)} Cr` : `₹${l} L`);
export const ROLE = { BAT: 'Batter', BOWL: 'Bowler', AR: 'All-rounder', WK: 'Keeper' };

// Signed admin token from /api/admin/login (never the admin key itself).
export const adminToken = () => localStorage.getItem('admin') || '';

// A random, anonymous id for this browser, for usage analytics only (no name or account behind it).
let device;
export function deviceId() {
  if (device) return device;
  // getRandomValues works everywhere, including plain-http addresses where randomUUID does not.
  const fresh = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
  try {
    device = localStorage.getItem('device') || fresh();
    localStorage.setItem('device', device);
  } catch {
    device = fresh(); // storage blocked (private mode): counts as a new visitor each time
  }
  return device;
}

// Records that a page was opened: where the visitor came from (referrer, campaign tags such as
// ?utm_source=instagram), their time zone, language and screen. Never blocks or breaks the app.
export function trackVisit(page) {
  try {
    const q = new URLSearchParams(location.search);
    const body = {
      device: deviceId(),
      page,
      ref: document.referrer,
      utm: { source: q.get('utm_source'), medium: q.get('utm_medium'), campaign: q.get('utm_campaign') },
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      lang: navigator.language,
      screen: `${screen.width}x${screen.height}`,
    };
    fetch('/api/t', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(
      () => {},
    );
  } catch {
    /* analytics must never get in the way */
  }
}

// Downloads a file that needs the room token, which travels in a header rather than the URL.
export async function download(url, token, fallbackName) {
  const res = await fetch(url, {
    headers: { ...(token ? { 'x-token': token } : {}), ...(adminToken() ? { 'x-admin-token': adminToken() } : {}) },
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed');
  const name = /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') || '')?.[1] || fallbackName;
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function api(url, { method = 'GET', body, file, token } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(file ? { 'Content-Type': 'application/octet-stream' } : {}),
      ...(token ? { 'x-token': token } : {}),
      ...(adminToken() ? { 'x-admin-token': adminToken() } : {}),
      'x-device': deviceId(),
    },
    body: file || (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

let pushToast = () => {};
export const toast = (text, kind = 'bad') => pushToast({ id: Math.random(), text, kind });
export function Toasts() {
  const [list, setList] = useState([]);
  useEffect(() => {
    pushToast = (t) => {
      setList((l) => [...l.slice(-2), t]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), 3200);
    };
  }, []);
  return html`<div class="toasts" role="status">${list.map((t) => html`<div key=${t.id} class="toast ${t.kind}">${t.text}</div>`)}</div>`;
}

// Photos come from the IPL image service, which can send the size we actually need.
export const photo = (p, w) => p.img?.replace(/([?&]w=)\d+/, `$1${w}`) || '';
const initialsOf = (name) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

export function Avatar({ p, size = 48 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [p.img]);
  return html`<span class="avatar" style=${{ width: size + 'px', height: size + 'px', fontSize: size * 0.4 + 'px' }}>
    ${
      p.img && !broken
        ? html`<img src=${photo(p, size > 64 ? 256 : 128)} alt="" loading="lazy" referrerpolicy="no-referrer" onError=${() => setBroken(true)} />`
        : initialsOf(p.name)
    }
  </span>`;
}

// The large cut-out. A player without a photo gets their initials at the same scale.
// A landscape photo is a head-and-shoulders shot, which has to sit higher to clear the name.
export function Cutout({ p, w = 828 }) {
  const [broken, setBroken] = useState(false);
  const [bust, setBust] = useState(false);
  useEffect(() => setBroken(false), [p.img]);
  return p.img && !broken
    ? html`<img class="cutout ${bust ? 'bust' : ''}" src=${photo(p, w)} alt="" onLoad=${(e) => setBust(e.target.naturalWidth > e.target.naturalHeight * 1.2)} referrerpolicy="no-referrer" onError=${() => setBroken(true)} />`
    : html`<span class="cutout initials" aria-hidden="true">${initialsOf(p.name)}</span>`;
}

// "Batter, overseas, uncapped"
export const about = (p) => [ROLE[p.role], p.overseas && 'overseas', !p.capped && 'uncapped'].filter(Boolean).join(', ');
export const Tags = ({ p, children }) => html`<small>${about(p)}${children}</small>`;

// Shown only to the team that could take this player back with Right To Match: green when it would be
// offered if another team won the player now, grey with the reason when not. `compact` (the one-line
// live bar) leaves the reason to the tooltip.
const RTM_SHORT = [
  [/^No RTM/, 'no cards left'],
  [/^You lead/, 'you lead'],
  [/^Squad is full/, 'squad full'],
  [/^Overseas/, 'overseas full'],
  [/^Remaining slots/, 'slots needed'],
  [/purse|keep/i, 'over budget'],
];
export function RtmTag({ info, compact }) {
  if (!info) return null;
  if (info.ok) return html`<span class="rtmtag ok" title="You can use Right To Match on this player">RTM</span>`;
  const short = RTM_SHORT.find(([re]) => re.test(info.why))?.[1] || 'not now';
  return html`<span class="rtmtag" title=${`Right To Match not available: ${info.why}`}>${compact ? 'RTM' : `RTM · ${short}`}</span>`;
}

// Each franchise gets a two-tone gradient and a text colour that reads on it, keyed by its
// default colour. A custom team, or a recoloured one, has them worked out from its colour.
const TONES = {
  '#f9cd05': ['#ffd21a', '#f39200', '#1a1300'],
  '#2f74d0': ['#1f5fc0', '#0a1f52', '#fff'],
  '#8fb3d9': ['#30527f', '#0c1830', '#fff'],
  '#8b5cf6': ['#6a34b8', '#250b4d', '#fff'],
  '#22d3ee': ['#0a7dab', '#122c72', '#fff'],
  '#3b82f6': ['#1c5fd8', '#061b5c', '#fff'],
  '#ef4444': ['#dd2633', '#7d0716', '#fff'],
  '#ec4899': ['#db2679', '#640d70', '#fff'],
  '#dc2626': ['#c3141f', '#1c090b', '#fff'],
  '#f97316': ['#dc4405', '#8a1004', '#fff'],
};
const luminance = (hex) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export function tint(t) {
  const c = String(t?.color || '').toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(c)) return {};
  const light = luminance(c) > 0.3;
  const [a, b, on] =
    TONES[c] ||
    (light
      ? [c, `color-mix(in oklab, ${c} 78%, #a04a00)`, '#151513']
      : [`color-mix(in oklab, ${c} 88%, black)`, `color-mix(in oklab, ${c} 42%, black)`, '#fff']);
  return { '--c': c, '--g1': a, '--g2': b, '--on': on };
}

// Official marks are loaded from iplt20.com, like the player photos.
let logos = {};
export const setLogos = (franchises) => {
  logos = Object.fromEntries(franchises.map((f) => [f.code, f.logo]));
};

// The IPL mark is white, so only place it on ink or a gradient.
// The Google Form for feedback. Empty hides the links.
export const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScMEH1gp1v9efk2XcouHshif1TFrT25IlWp_LWxdElCVH64NQ/viewform';

// Auction Room's own mark, a gavel. It's an unofficial fan game, so the header carries no IPL logo.
export function Brand({ height = 28, word = false }) {
  return html`<span class="brand" role="img" aria-label="Auction Room" style=${{ height: height + 'px', fontSize: Math.round(height * 0.78) + 'px' }}>
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor" stroke="currentColor"><rect x="5" y="7" width="16" height="8" rx="2" stroke="none" transform="rotate(-40 13 11)" /><path d="M15.5 13.5 24 23" stroke-width="3.6" stroke-linecap="round" /><rect x="4" y="25" width="13" height="3.5" rx="1.2" stroke="none" /></svg>
    ${word && html`<b aria-hidden="true">Auction Room</b>`}
  </span>`;
}

// `on` says the badge sits on a gradient, where the dark-background mark is the right one.
export function TeamBadge({ t, size = 34, on }) {
  const logo = logos[t.franchise ?? t.code];
  const src = on ? logo : logo?.replace('icon-dark', 'icon-light');
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return html`<span class="badge ${src && !broken ? '' : 'plain'}" title=${t.name}
    style=${{ ...tint(t), width: size + 'px', height: size + 'px', fontSize: size * 0.36 + 'px' }}>
    ${
      src && !broken
        ? html`<img src=${src} alt=${t.short || t.code} referrerpolicy="no-referrer" onError=${() => setBroken(true)} />`
        : t.short || t.code
    }
  </span>`;
}

const ICONS = {
  menu: 'M3 8h18M3 16h18',
  sound: 'M3 9v6h4l6 5V4L7 9zM17 8v8M21 5v14',
  mute: 'M3 9v6h4l6 5V4L7 9zM17 9l5 6M22 9l-5 6',
  undo: 'M8 5L3 10l5 5M3 10h18v9',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15',
  close: 'M5 5l14 14M19 5L5 19',
  up: 'M4 15l8-8 8 8',
  down: 'M4 9l8 8 8-8',
  check: 'M4 12l6 6L20 6',
};
export function Icon({ name, size = 22 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="square" aria-hidden="true"><path d=${ICONS[name]} /></svg>`;
}

// Laptops and TVs get a different arrangement, not just a stretched phone.
export function useWide() {
  const [query] = useState(() => matchMedia('(min-width: 900px)'));
  const [wide, setWide] = useState(query.matches);
  useEffect(() => {
    const change = () => setWide(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return wide;
}

// Counts up to a new price instead of jumping to it.
export function useRoll(target, resetKey) {
  const [shown, setShown] = useState(target);
  const from = useRef({ value: target, key: resetKey });
  useEffect(() => {
    const start = from.current.value;
    const jump = from.current.key !== resetKey || target <= start || matchMedia('(prefers-reduced-motion: reduce)').matches;
    from.current = { value: target, key: resetKey };
    if (jump) {
      setShown(target);
      return;
    }
    const began = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - began) / 380);
      setShown(t === 1 ? target : Math.round((start + (target - start) * (1 - (1 - t) ** 3)) / 5) * 5);
      if (t < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [target, resetKey]);
  return shown;
}

// The host's control for sending a player to another set. Reads as a link, opens as a list.
export function MoveSet({ p, state, act, label }) {
  const move = async (e) => {
    const set = state.sets.find((s) => s.id === e.target.value);
    e.target.value = label ? '' : p.set;
    if (set && set.id !== p.set && (await act('player.bulk', { ids: [p.id], set: set.id })))
      toast(`${p.name} moved to ${set.name}`, 'good');
  };
  return html`<select class="move" aria-label="Move ${p.name} to another set" value=${label ? '' : p.set} onChange=${move}>
    ${label && html`<option value="">${label}</option>`}
    ${state.sets.filter((s) => !label || s.id !== p.set).map((s) => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select>`;
}
export const canMove = (p, state) => state.me.host && ['lobby', 'retention'].includes(state.phase) && p.status === 'pool';

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  return html`<div class="overlay" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-label=${title}>
      <header><h2>${title}</h2><button class="icon" aria-label="Close" onClick=${onClose}><${Icon} name="close" /></button></header>
      ${children}
    </div>
  </div>`;
}

// The ready-made player lists, plus choosing by hand. About 33 seconds a player, from real games.
export const roughTime = (n) => `about ${Math.max(0.5, Math.round((n * 0.55) / 30) / 2)} hours`;
const LIST_NOTES = {
  top: 'Marquees, the first four sets of each role, Batters 5 and Bowlers 5–6. The rest are reserves teams can bring back in the accelerated rounds.',
  all: 'Every set, from the marquees to the last bowlers.',
  custom: 'Tick whole sets or single players yourself.',
};
export function ListChoice({ presets, value, onChange }) {
  const options = [...presets.map((p) => [p.id, p.name, `${p.players} players, ${roughTime(p.players)}`]), ['custom', 'Choose myself', '']];
  return html`<div class="lists" role="radiogroup" aria-label="Players in the auction">${options.map(
    ([
      id,
      name,
      size,
    ]) => html`<button type="button" key=${id} role="radio" aria-checked=${value === id} class=${value === id ? 'on' : ''} onClick=${() => onChange(id)}>
      <b>${name}</b>${size && html`<span>${size}</span>`}<small>${LIST_NOTES[id]}</small></button>`,
  )}</div>`;
}

// Two-tap confirmation that works everywhere without browser pop-ups.
export function Confirm({ onYes, class: cls = 'btn', children, ask = 'Tap again to confirm', disabled, label }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);
  return html`<button type="button" class="${cls} ${armed ? 'armed' : ''}" disabled=${disabled} aria-label=${armed ? undefined : label}
    onClick=${() => (armed ? (setArmed(false), onYes()) : setArmed(true))}>${armed ? ask : children}</button>`;
}

// Seconds left on the server's clock; `skew` corrects for a phone whose clock is off.
export function useCountdown(deadline, skew) {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => redraw((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline ? Math.max(0, deadline - (Date.now() + skew)) / 1000 : 0;
}
