// Career T20 numbers for the player on the block and for any player someone taps.
// The numbers come from /data/player-stats.json, built by scripts/make-stats.py from Cricsheet.
// They are shown to people only: the auction engine and the AI ranking never read them.
import { html, useState, useEffect, createContext, useContext } from '/vendor/htm.js';
import { Avatar, Modal, about, money } from '/js/ui.js';
import { statParts, seasonParts, fmt as n } from '/js/figures.js';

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

// One line of four numbers behind a badge saying where they come from (IPL, T20I, T20 or a
// season), each badge its own colour. Phones get the short form of each item, so it stays one line.
function Line({ line }) {
  return html`<b class="src ${line.src}">${line.label}</b>${line.parts.map(
    ([full, short]) => html`<span key=${full}><i class="full">${full}</i><i class="short">${short}</i></span>`,
  )}`;
}

export function StatLine({ p, stats, onOpen }) {
  if (!stats) return null;
  const line = statParts(p, stats.players[p.name]);
  const text = line ? html`<${Line} line=${line} />` : html`<span>No T20 record</span>`;
  return onOpen
    ? html`<button class="statline" onClick=${onOpen} aria-label="${p.name}: full stats">${text}<i class="more" aria-hidden="true">›</i></button>`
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

// What sits at the top of a player sheet. During a live auction the room puts the live bid there,
// as on its other screens, so a team can keep bidding while it reads a player's numbers. Given
// the sheet's own close, so the bar can take the team back to the auction.
export const SheetBid = createContext(null);

export function StatSheet({ p, onClose }) {
  const stats = useStats();
  const bar = useContext(SheetBid);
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
    ${bar?.(onClose)}
    <div class="statsheet">
      <div class="row"><${Avatar} p=${p} size=${56} /><div>${about(p)}<small>${p.team ? `${p.team} · ` : ''}Base ${money(p.base)}</small></div></div>
      ${!stats && html`<p class="muted">Loading stats…</p>`}
      ${last && html`<p class="statline season" aria-label="IPL ${season} season"><${Line} line=${seasonParts(p, rec, season)} /></p>`}
      ${cols.length > 0 && !last && season && html`<p class="noseason">Did not play IPL ${season}</p>`}
      ${stats && !cols.length && html`<p class="empty">No T20 record in the data yet.</p>`}
      ${
        cols.length > 0 &&
        html`<h3 class="careerhead">Career</h3><table class="stats">
        <thead><tr><th></th>${cols.map(([l]) => html`<th key=${l}>${l}</th>`)}</tr></thead>
        <tbody>${ROWS.filter(([, , show]) => !show || show(p)).map(
          ([label, get]) => html`<tr key=${label}><th>${label}</th>${cols.map(([l, r]) => html`<td key=${l}>${get(r) ?? '–'}</td>`)}</tr>`,
        )}</tbody>
      </table>`
      }
      ${rec?.partial && html`<p class="muted">${rec.partial}, so there is no T20I column.</p>`}
      ${stats && html`<p class="muted small">Career numbers to the end of ${stats.through}, from Cricsheet open data. For fun only: the AI ranking does not use them.</p>`}
    </div>
  </${Modal}>`;
}
