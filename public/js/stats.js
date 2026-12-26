// Career T20 numbers for the player on the block and for any player someone taps.
// The numbers come from /data/player-stats.json, built by scripts/make-stats.py from Cricsheet.
// They are shown to people only: the auction engine and the AI ranking never read them.
import { html, useState, useEffect } from '/vendor/htm.js';
import { Avatar, Modal, about, money } from '/js/ui.js';

let loading = null;
const load = () =>
  (loading ||= fetch('/data/player-stats.json')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null));

// Loads the file once per page; every component shares it.
export function useStats() {
  const [doc, setDoc] = useState(null);
  useEffect(() => {
    let live = true;
    load().then((d) => live && setDoc(d));
    return () => (live = false);
  }, []);
  return doc;
}

// The record to lead with: IPL once a player has a real IPL career, otherwise their T20
// internationals, otherwise every T20 they have played.
const MIN_IPL = 5;
export function headline(rec) {
  if (!rec) return null;
  if (rec.ipl?.m >= MIN_IPL) return ['IPL', rec.ipl];
  if (rec.t20i) return ['T20I', rec.t20i];
  if (rec.t20) return ['T20', rec.t20];
  return rec.ipl ? ['IPL', rec.ipl] : null;
}

// Rates are missing from the data when there is nothing to divide by (no dismissals, no balls).
const has = (x) => x !== undefined && x !== null;
const n = (x) => (has(x) ? x.toLocaleString('en-IN') : '–');
const batting = (r) => [`${n(r.runs)} runs`, has(r.avg) && `Avg ${r.avg}`, has(r.sr) && `SR ${r.sr}`];
const bowling = (r) => [`${n(r.w)} wkts`, has(r.econ) && `Econ ${r.econ}`, has(r.bavg) && `Avg ${r.bavg}`];

// One short line, chosen by role, e.g. "IPL · 282 M · 9,336 runs · Avg 40.4 · SR 134.8".
export function statParts(p, rec) {
  const top = headline(rec);
  if (!top) return null;
  const [label, r] = top;
  const body =
    p.role === 'BOWL'
      ? bowling(r)
      : p.role === 'AR'
        ? [`${n(r.runs)} runs`, has(r.sr) && `SR ${r.sr}`, `${n(r.w)} wkts`, has(r.econ) && `Econ ${r.econ}`]
        : batting(r);
  return { label, parts: [`${r.m} M`, ...body.filter(Boolean)] };
}

export function StatLine({ p, stats, onOpen }) {
  if (!stats) return null;
  const line = statParts(p, stats.players[p.name]);
  const text = line
    ? html`<b>${line.label}</b>${line.parts.map((x) => html`<span key=${x}>${x}</span>`)}`
    : html`<span>No T20 record</span>`;
  return onOpen
    ? html`<button class="statline" onClick=${onOpen} aria-label="${p.name}: full stats">${text}</button>`
    : html`<p class="statline">${text}</p>`;
}

const ROWS = [
  ['Matches', (r) => r.m],
  ['Runs', (r) => n(r.runs)],
  ['Highest', (r) => r.hs],
  ['Average', (r) => r.avg],
  ['Strike rate', (r) => r.sr],
  ['50s / 100s', (r) => `${r.f50} / ${r.h100}`],
  ['Wickets', (r) => r.w],
  ['Best', (r) => r.best],
  ['Economy', (r) => r.econ],
  ['Bowling avg', (r) => r.bavg],
  ['Catches', (r) => r.ct],
  ['Stumpings', (r) => r.st, (p) => p.role === 'WK'],
];

export function StatSheet({ p, onClose }) {
  const stats = useStats();
  const rec = stats?.players[p.name];
  const cols = rec
    ? [
        ['IPL', rec.ipl],
        ['T20I', rec.t20i],
        ['All T20', rec.t20],
      ].filter(([, r]) => r)
    : [];
  const last = rec?.ipl_last;
  const season = stats?.lastSeason;
  return html`<${Modal} title=${p.name} onClose=${onClose}>
    <div class="statsheet">
      <div class="row"><${Avatar} p=${p} size=${56} /><div>${about(p)}<small>${p.team ? `${p.team} · ` : ''}Base ${money(p.base)}</small></div></div>
      ${!stats && html`<p class="muted">Loading stats…</p>`}
      ${stats && !cols.length && html`<p class="empty">No T20 record in the data yet.</p>`}
      ${
        cols.length > 0 &&
        html`<table class="stats">
        <thead><tr><th></th>${cols.map(([l]) => html`<th key=${l}>${l}</th>`)}</tr></thead>
        <tbody>${ROWS.filter(([, , show]) => !show || show(p)).map(
          ([label, get]) => html`<tr key=${label}><th>${label}</th>${cols.map(([l, r]) => html`<td key=${l}>${get(r) ?? '–'}</td>`)}</tr>`,
        )}</tbody>
      </table>`
      }
      ${
        last &&
        html`<p class="season"><b>IPL ${season}</b> ${[`${last.m} M`, ...(p.role === 'BOWL' ? bowling(last) : p.role === 'AR' ? [...batting(last).slice(0, 1), `${n(last.w)} wkts`] : batting(last))].filter(Boolean).join(' · ')}</p>`
      }
      ${rec?.partial && html`<p class="muted">${rec.partial}, so there is no T20I column.</p>`}
      ${stats && html`<p class="muted small">Career numbers to the end of ${stats.through}, from Cricsheet open data. For fun only: the AI ranking does not use them.</p>`}
    </div>
  </${Modal}>`;
}
