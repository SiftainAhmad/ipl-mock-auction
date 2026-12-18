// Playing XI rules and the stored ranking. Pure functions on the session, like engine.js.
// s.xi[teamId]   = { ids: [batting order], captain, locked }
// s.verdict      = { status: 'running' | 'done' | 'error', ... } once the host starts the ranking
import { RuleError, squadOf } from './engine.js';

const fail = (msg) => {
  throw new RuleError(msg);
};

export const XI_SIZE = 11;
export const XI_OVERSEAS_MAX = 4;

const teamOf = (s, id) => s.teams.find((t) => t.id === id) || fail('Team not found');
const xiOf = (s, teamId) => ((s.xi ||= {})[teamId] ||= { ids: [], captain: null, locked: false });

// What a squad cannot do, whatever XI is picked: fewer than 11 players, or no keeper.
export function squadIssues(s, teamId) {
  const q = squadOf(s, teamId);
  const out = [];
  if (q.length < XI_SIZE) out.push(`only ${q.length} players`);
  if (!q.some((p) => p.role === 'WK')) out.push('no wicketkeeper');
  return out;
}

// How many must be picked: 11, or the whole squad when it is short.
const sizeFor = (s, teamId) => Math.min(XI_SIZE, squadOf(s, teamId).length);

// Returns the reasons an XI is not valid (empty when it is).
export function xiProblems(s, teamId, { ids = [], captain } = {}) {
  const squad = new Map(squadOf(s, teamId).map((p) => [p.id, p]));
  const picks = ids.map((id) => squad.get(id));
  const out = [];
  if (new Set(ids).size !== ids.length) out.push('A player is picked twice');
  if (picks.some((p) => !p)) out.push('A picked player is not in your squad');
  const need = sizeFor(s, teamId);
  if (ids.length !== need) out.push(`Pick exactly ${need} players (${ids.length} picked)`);
  const hasKeeper = [...squad.values()].some((p) => p.role === 'WK');
  if (hasKeeper && !picks.some((p) => p?.role === 'WK')) out.push('Pick at least one wicketkeeper');
  const os = picks.filter((p) => p?.overseas).length;
  if (os > XI_OVERSEAS_MAX) out.push(`At most ${XI_OVERSEAS_MAX} overseas players (${os} picked)`);
  if (!captain || !ids.includes(captain)) out.push('Choose a captain from your XI');
  return out;
}

function requireOpen(s) {
  if (s.phase !== 'finished') fail('Playing XIs are picked after the auction is finished');
  if (s.verdict && s.verdict.status !== 'error') fail('The ranking has already started');
}

// A draft: saved as it is, so a half-picked XI survives a refresh. Not checked until it is locked.
export function saveXI(s, teamId, { ids, captain }) {
  requireOpen(s);
  teamOf(s, teamId);
  const x = xiOf(s, teamId);
  if (x.locked) fail('Unlock your XI to change it');
  const squad = new Set(squadOf(s, teamId).map((p) => p.id));
  const clean = [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter((id) => squad.has(id)).slice(0, XI_SIZE);
  x.ids = clean;
  x.captain = clean.includes(captain) ? captain : null;
}

export function lockXI(s, teamId, locked) {
  requireOpen(s);
  const t = teamOf(s, teamId);
  const x = xiOf(s, teamId);
  if (locked) {
    const problems = xiProblems(s, teamId, x);
    if (problems.length) fail(problems[0]);
  }
  x.locked = !!locked;
  s.log.push({ at: Date.now(), type: 'xi', text: `${t.name} ${locked ? 'locked' : 'unlocked'} their playing XI` });
}

// Batting order used when the app has to arrange an XI: keepers and batters, then all-rounders, then bowlers.
const ORDER = { WK: 0, BAT: 0, AR: 1, BOWL: 2 };

// A valid XI for a team that did not lock one: its draft if that is valid, otherwise the most
// expensive players, keeping a keeper, the overseas limit and at least five bowling options.
export function autoXI(s, teamId) {
  const draft = s.xi?.[teamId];
  if (draft && !xiProblems(s, teamId, draft).length) return { ids: [...draft.ids], captain: draft.captain };
  const squad = squadOf(s, teamId).sort((a, b) => b.price - a.price);
  const need = sizeFor(s, teamId);
  const picks = [];
  const take = (p) => {
    if (p && !picks.includes(p)) picks.push(p);
  };
  const os = () => picks.filter((p) => p.overseas).length;
  const fits = (p) => !picks.includes(p) && (!p.overseas || os() < XI_OVERSEAS_MAX);
  take(squad.find((p) => p.role === 'WK' && fits(p)) || squad.find((p) => p.role === 'WK'));
  for (const p of squad)
    if (picks.filter((x) => x.role === 'BOWL' || x.role === 'AR').length < 5 && (p.role === 'BOWL' || p.role === 'AR') && fits(p)) take(p);
  for (const p of squad) if (picks.length < need && fits(p)) take(p);
  for (const p of squad) if (picks.length < need) take(p); // only when overseas players are all that is left
  const ids = picks
    .slice(0, need)
    .sort((a, b) => ORDER[a.role] - ORDER[b.role] || b.price - a.price)
    .map((p) => p.id);
  // Captain: the most expensive player in the XI (the squad is sorted by price).
  return { ids, captain: squad.find((p) => ids.includes(p.id))?.id || null };
}

// Everything the judge needs about each team, fixed at the moment the host starts.
export function lineups(s) {
  return s.teams.map((t) => {
    const x = s.xi?.[t.id];
    const locked = !!x?.locked && !xiProblems(s, t.id, x).length;
    const { ids, captain } = locked ? x : autoXI(s, t.id);
    const squad = squadOf(s, t.id);
    const card = (p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      overseas: !!p.overseas,
      capped: p.capped !== false,
      price: p.price,
      via: p.via || 'auction',
    });
    return {
      teamId: t.id,
      name: t.name,
      short: t.short,
      xi: ids.map((id) => card(squad.find((p) => p.id === id))),
      captain: squad.find((p) => p.id === captain)?.name || null,
      bench: squad
        .filter((p) => !ids.includes(p.id))
        .sort((a, b) => b.price - a.price)
        .map(card),
      purse: t.purse,
      spent: squad.reduce((n, p) => n + p.price, 0),
      autoPicked: !locked,
      issues: squadIssues(s, t.id),
    };
  });
}

// Cancelling a sale or reopening changes squads, so an old XI lock or ranking no longer holds.
export function resetAfterSquadChange(s) {
  if (s.verdict?.status === 'running') fail('Wait for the ranking to finish first');
  delete s.verdict;
  for (const x of Object.values(s.xi || {})) x.locked = false;
}
