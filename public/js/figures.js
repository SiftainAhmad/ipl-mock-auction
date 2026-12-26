// Which career and season numbers to show for a player, chosen by role. Plain functions with no
// imports, so the page and the tests share them.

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
export const has = (x) => x !== undefined && x !== null;
export const fmt = (x) => (has(x) ? x.toLocaleString('en-IN') : '–');
const batting = (r) => [`${fmt(r.runs)} runs`, has(r.avg) && `Avg ${r.avg}`, has(r.sr) && `SR ${r.sr}`];
const bowling = (r) => [`${fmt(r.w)} wkts`, has(r.econ) && `Econ ${r.econ}`, has(r.bavg) && `Avg ${r.bavg}`];

// One short line, chosen by role, e.g. "IPL · 282 M · 9,336 runs · Avg 40.4 · SR 134.8".
// An all-rounder has two skills to show, so it leaves out matches to stay on one line on a phone.
export function statParts(p, rec) {
  const top = headline(rec);
  if (!top) return null;
  const [label, r] = top;
  const body =
    p.role === 'BOWL'
      ? bowling(r)
      : p.role === 'AR'
        ? [`${fmt(r.runs)} runs`, has(r.sr) && `SR ${r.sr}`, `${fmt(r.w)} wkts`, has(r.econ) && `Econ ${r.econ}`]
        : batting(r);
  return { label, parts: [...(p.role === 'AR' ? [] : [`${r.m} M`]), ...body.filter(Boolean)] };
}

// The four numbers that matter most for a season, chosen by role.
const SEASON = {
  BAT: [
    ['Runs', (r) => fmt(r.runs)],
    ['Average', (r) => r.avg],
    ['Strike rate', (r) => r.sr],
    ['Highest', (r) => r.hs],
  ],
  BOWL: [
    ['Wickets', (r) => fmt(r.w)],
    ['Economy', (r) => r.econ],
    ['Average', (r) => r.bavg],
    ['Best', (r) => r.best],
  ],
  AR: [
    ['Runs', (r) => fmt(r.runs)],
    ['Strike rate', (r) => r.sr],
    ['Wickets', (r) => fmt(r.w)],
    ['Economy', (r) => r.econ],
  ],
};
export const seasonFigures = (p, r) => (SEASON[p.role] || SEASON.BAT).map(([label, get]) => [label, get(r) ?? '–']);
