import { html, useState, useEffect } from '/vendor/htm.js';

export const money = (l) => (l >= 100 ? `₹${+(l / 100).toFixed(2)} Cr` : `₹${l} L`);
export const ROLE = { BAT: 'Batter', BOWL: 'Bowler', AR: 'All-rounder', WK: 'Keeper' };

export async function api(url, { method = 'GET', body, file, token } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(file ? { 'Content-Type': 'application/octet-stream' } : {}),
      ...(token ? { 'x-token': token } : {}),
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

export function Avatar({ p, size = 44 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [p.img]);
  const initials = p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
  return html`<span class="avatar" style=${{ width: size + 'px', height: size + 'px', fontSize: size * 0.34 + 'px' }}>
    ${p.img && !broken
      ? html`<img src=${p.img} alt="" loading="lazy" referrerpolicy="no-referrer" onError=${() => setBroken(true)} />`
      : initials}
  </span>`;
}

export function Tags({ p }) {
  return html`<span class="tags">
    <span class="tag ${p.role}">${ROLE[p.role]}</span>
    ${p.overseas && html`<span class="tag os">Overseas</span>`}
    ${!p.capped && html`<span class="tag">Uncapped</span>`}
  </span>`;
}

// Official marks are loaded from iplt20.com, like the player photos.
export const IPL_LOGO = 'https://images.ctfassets.net/jot2qw8s50z1/68BTfjWpntEFEBXMhfs9Jf/27b791fb9dc3ee514ef5cddb5e6defb8/image.png?w=240';
let logos = {};
export const setLogos = (franchises) => { logos = Object.fromEntries(franchises.map((f) => [f.code, f.logo])); };

export function Brand({ height = 28 }) {
  const [broken, setBroken] = useState(false);
  return broken
    ? html`<b class="brand">IPL</b>`
    : html`<img class="brand" src=${IPL_LOGO} alt="IPL" style=${{ height: height + 'px' }} referrerpolicy="no-referrer" onError=${() => setBroken(true)} />`;
}

export function TeamBadge({ t, size = 34 }) {
  const src = logos[t.franchise ?? t.code];
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return html`<span class="badge ${src && !broken ? 'logo' : ''}" title=${t.name}
    style=${{ '--c': t.color, width: size + 'px', height: size + 'px', fontSize: size * 0.3 + 'px' }}>
    ${src && !broken
      ? html`<img src=${src} alt=${t.short || t.code} referrerpolicy="no-referrer" onError=${() => setBroken(true)} />`
      : t.short || t.code}
  </span>`;
}

const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  gavel: 'M14 4l6 6M11 7l6 6M12.5 5.5l-4 4 6 6 4-4M10.5 11.5L3 19l2 2 7.5-7.5',
  squads: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-4 3-6 7-6s7 2 7 6M17 4.5a3.5 3.5 0 010 6.5M19 14.5c2 1 3 2.8 3 5.5',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  rules: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M16 4v4M10 10v4M18 16v4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  sound: 'M4 9v6h4l5 4V5L8 9H4zM16 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12',
  mute: 'M4 9v6h4l5 4V5L8 9H4zM17 9l5 6M22 9l-5 6',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4l13 8-13 8z',
  next: 'M5 12h14M13 6l6 6-6 6',
  skip: 'M5 5l9 7-9 7zM18 5v14',
  undo: 'M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-2',
  trash: 'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13',
  close: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
};
export function Icon({ name, size = 20 }) {
  return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${ICONS[name]} /></svg>`;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  return html`<div class="overlay" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-label=${title}>
      <header><h3>${title}</h3><button class="icon" aria-label="Close" onClick=${onClose}><${Icon} name="close" /></button></header>
      ${children}
    </div>
  </div>`;
}

// Two-tap confirmation that works everywhere without browser pop-ups.
export function Confirm({ onYes, class: cls = 'btn', children, ask = 'Tap again to confirm', disabled }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);
  return html`<button type="button" class="${cls} ${armed ? 'armed' : ''}" disabled=${disabled}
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
