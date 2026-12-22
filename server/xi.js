// Playing 12 rules. Pure functions on the session, like engine.js. The code and the saved auctions
// still call it "xi", from when it was eleven players.
// s.xi[teamId]   = { ids: [12 batting slots, null when empty], captain, locked }
// s.verdict      = { status: 'awaiting' | 'done', teams, answers, ... } once the host starts the ranking
import { RuleError, squadOf } from './engine.js';
import { toSlots } from '../public/js/slots.js';

const fail = (msg) => {
  throw new RuleError(msg);
};

export const XI_SIZE = 12;
export const XI_OVERSEAS_MAX = 4;

const teamOf = (s, id) => s.teams.find((t) => t.id === id) || fail('Team not found');
const xiOf = (s, teamId) => ((s.xi ||= {})[teamId] ||= { ids: [], captain: null, locked: false });

// What a squad cannot do, whatever 12 is picked: fewer than 12 players, or no keeper.
export function squadIssues(s, teamId) {
  const q = squadOf(s, teamId);
  const out = [];
  if (q.length < XI_SIZE) out.push(`only ${q.length} players`);
  if (!q.some((p) => p.role === 'WK')) out.push('no wicketkeeper');
  return out;
}

// How many must be picked: 12, or the whole squad when it is short.
const sizeFor = (s, teamId) => Math.min(XI_SIZE, squadOf(s, teamId).length);

// Returns the reasons a Playing 12 is not valid (empty when it is).
export function xiProblems(s, teamId, { ids: slots = [], captain } = {}) {
  const ids = slots.filter(Boolean); // empty slots don't count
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
  if (!captain || !ids.includes(captain)) out.push('Choose a captain from your Playing 12');
  return out;
}

// A team can draft its Playing 12 from its first purchase, during the auction; it is locked
// only once the auction is finished.
function requireDraft(s) {
  if (!['live', 'accel_select', 'finished'].includes(s.phase)) fail('The Playing 12 opens once the auction starts');
  if (s.verdict) fail('The ranking has already started');
}
function requireOpen(s) {
  if (s.phase !== 'finished') fail('Lock your Playing 12 once the auction is finished');
  if (s.verdict) fail('The ranking has already started');
}

// Every Playing 12 is private to its team until every team with players has locked (or the
// ranking starts). Then all are shown together, so nobody, host included, gets an early look.
export function allLocked(s) {
  const playing = s.teams.filter((t) => squadOf(s, t.id).length);
  return playing.length > 0 && playing.every((t) => s.xi?.[t.id]?.locked);
}
export const revealed = (s) => !!s.verdict || allLocked(s);

// A draft: saved as it is, so a half-picked side survives a refresh. Not checked until it is locked.
export function saveXI(s, teamId, { ids, captain }) {
  requireDraft(s);
  teamOf(s, teamId);
  const x = xiOf(s, teamId);
  if (x.locked) fail('Unlock your Playing 12 to change it');
  const squad = new Set(squadOf(s, teamId).map((p) => p.id));
  // Twelve slots: anything not in the squad, or picked twice, becomes an empty slot.
  const seen = new Set();
  const clean = toSlots(Array.isArray(ids) ? ids.slice(0, XI_SIZE) : []).map((id) => {
    const ok = id !== null && squad.has(String(id)) && !seen.has(String(id));
    if (ok) seen.add(String(id));
    return ok ? String(id) : null;
  });
  x.ids = clean;
  x.captain = seen.has(captain) ? captain : null;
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
  s.log.push({ at: Date.now(), type: 'xi', text: `${t.name} ${locked ? 'locked' : 'unlocked'} their Playing 12` });
}

// Batting order used when the app has to pick a side: keepers and batters, then all-rounders, then bowlers.
const ORDER = { WK: 0, BAT: 0, AR: 1, BOWL: 2 };

// A valid Playing 12 for a team that did not lock one: its draft if that is valid, otherwise the most
// expensive players, keeping a keeper, the overseas limit and at least five bowling options.
export function autoXI(s, teamId) {
  const draft = s.xi?.[teamId];
  if (draft && !xiProblems(s, teamId, draft).length) return { ids: draft.ids.filter(Boolean), captain: draft.captain };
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
  // Captain: the most expensive player picked (the squad is sorted by price).
  return { ids, captain: squad.find((p) => ids.includes(p.id))?.id || null };
}

// Everything the judge needs about each team, fixed at the moment the host starts.
export function lineups(s) {
  return s.teams.map((t) => {
    const x = s.xi?.[t.id];
    const locked = !!x?.locked && !xiProblems(s, t.id, x).length;
    const { ids: order, captain } = locked ? x : autoXI(s, t.id);
    const ids = order.filter(Boolean);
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

// Cancelling a sale or reopening changes squads, so an old lock or ranking no longer holds.
export function resetAfterSquadChange(s) {
  delete s.verdict;
  for (const x of Object.values(s.xi || {})) x.locked = false;
}

// Auctions saved by an older version: an unfinished ranking goes back to picking sides, and a locked
// eleven is unlocked so its team can add a twelfth player. A finished old ranking is kept and shown in full.
export function upgrade(s) {
  const v = s.verdict;
  if (v?.status === 'done') {
    if ('revealed' in v) delete v.revealed;
    return;
  }
  if (v && !v.answers) delete s.verdict;
  if (s.verdict) return;
  for (const [teamId, x] of Object.entries(s.xi || {})) if (x.locked && xiProblems(s, teamId, x).length) x.locked = false;
}
