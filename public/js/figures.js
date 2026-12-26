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

// Each item has a full form for wide screens and a short one for phones, where four items and the
// source badge must fit on one line: ['9,336 runs', '9,336 R'].
const item = (value, full, short = full) => [`${value} ${full}`, `${value} ${short}`];
const rate = (x, full, short = full) => has(x) && [`${full} ${x}`, `${short} ${x}`];
const matches = (r) => item(r.m, 'M');
const runs = (r) => item(fmt(r.runs), 'runs', 'R');
const wkts = (r) => item(fmt(r.w), 'wkts', 'W');

// The four items for a record, chosen by role. An all-rounder has two skills to show, so it leaves
// out matches to stay four items long, like every other role.
export function lineParts(p, r) {
  const parts =
    p.role === 'BOWL'
      ? [matches(r), wkts(r), rate(r.econ, 'Econ', 'Eco'), rate(r.bavg, 'Avg')]
      : p.role === 'AR'
        ? [runs(r), rate(r.sr, 'SR'), wkts(r), rate(r.econ, 'Econ', 'Eco')]
        : [matches(r), runs(r), rate(r.avg, 'Avg'), rate(r.sr, 'SR')];
  return parts.filter(Boolean);
}

// Where a line's numbers come from, which also picks the badge colour.
export const SOURCES = { IPL: 'ipl', T20I: 't20i', T20: 't20' };

// The career line on the bidding card, e.g. IPL · 282 M · 9,336 R · Avg 40.4 · SR 134.8.
export function statParts(p, rec) {
  const top = headline(rec);
  if (!top) return null;
  const [label, r] = top;
  return { label, src: SOURCES[label], parts: lineParts(p, r) };
}

// The latest IPL season, as the same kind of line, for the player sheet.
export function seasonParts(p, rec, season) {
  const r = rec?.ipl_last;
  return r ? { label: `IPL ${season}`, src: 'season', parts: lineParts(p, r) } : null;
}
