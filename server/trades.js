// Trades between teams while the auction runs. Pure functions on the session, like engine.js.
// s.listings[playerId] = { teamId, want: 'cash' | 'swap' | 'either' }   shown to everyone
// s.trades = [{ id, from, to, give, get, cash, status, ... }]           `give` and `get` are player ids
//   cash    lakh that `from` pays `to`; negative when `to` pays
//   status  offered -> accepted -> approved -> done (-> undone), or declined / withdrawn / cancelled
// Only the cash moves between purses. A player keeps the price they were bought for, so each trade
// changes team.tradeAdjust to balance the prices that moved (see spent() in engine.js).
import { randomUUID } from 'node:crypto';
import { RuleError, ROLES, squadOf, remaining, note, money, cheapestBase } from './engine.js';

const fail = (msg) => {
  throw new RuleError(msg);
};
const OPEN = ['offered', 'accepted', 'approved'];
const RUNNING = ['live', 'accel_select'];
const WANTS = ['cash', 'swap', 'either'];
const MAX_PLAYERS = 5; // on each side
const MAX_OPEN = 5; // offers one team may have waiting

const teamOf = (s, id) => s.teams.find((t) => t.id === id) || fail('Team not found');
const playerOf = (s, id) => s.players.find((p) => p.id === id) || fail('Player not found');
const isOpen = (t) => OPEN.includes(t.status);
const owns = (s, teamId, id) => s.players.find((p) => p.id === id)?.soldTo === teamId;
const stillOwned = (s, t) => t.give.every((id) => owns(s, t.from, id)) && t.get.every((id) => owns(s, t.to, id));
export const tradesUsed = (s, teamId) =>
  (s.trades || []).filter((t) => t.status === 'done' && (t.from === teamId || t.to === teamId)).length;

function requireTrading(s) {
  if (!s.settings.tradesEnabled) fail('Trading is turned off in this auction');
  if (!RUNNING.includes(s.phase)) fail('Trades are only possible while the auction is running');
}

export function describe(s, t) {
  const name = (id) => s.players.find((p) => p.id === id)?.name || 'a player';
  const side = (ids, cash) => [...ids.map(name), ...(cash > 0 ? [money(cash)] : [])].join(' + ');
  return `${teamOf(s, t.from).short} give ${side(t.give, t.cash)} to ${teamOf(s, t.to).short} for ${side(t.get, -t.cash)}`;
}

// Players a squad still has to buy: for missing roles, and in total.
function need(s, squad) {
  const { squadMin, roleMin } = s.settings;
  const roles = ROLES.reduce((n, r) => n + Math.max(0, roleMin[r] - squad.filter((p) => p.role === r).length), 0);
  return { roles, total: Math.max(squadMin - squad.length, roles, 0) };
}

// Why a team could not take its side of a deal, or null. The same limits as for a bid.
function sideProblem(s, teamId, out, into, pays) {
  const st = s.settings;
  const { short } = teamOf(s, teamId);
  const before = squadOf(s, teamId);
  const after = [...before.filter((p) => !out.includes(p.id)), ...into.map((id) => playerOf(s, id))];
  if (after.length > st.squadMax) return `${short} would have more than ${st.squadMax} players`;
  if (after.filter((p) => p.overseas).length > st.overseasMax) return `${short} would have more than ${st.overseasMax} overseas players`;
  const left = need(s, after);
  const more = left.total > need(s, before).total;
  if (left.roles > st.squadMax - after.length) return `${short} would not have room for the roles they still need`;
  const available = s.players.filter((p) => p.status === 'pool' || p.status === 'unsold').length;
  if (more && left.total > available) return `${short} could no longer complete their squad`;
  const purse = remaining(s, teamId) - pays;
  const reserve = left.total * cheapestBase(s);
  if (purse < 0) return `${short} do not have enough purse`;
  // The reserve only matters to a side that pays, or that now has more players to buy.
  if (purse < reserve && (pays > 0 || more)) return `${short} must keep ${money(reserve)} to complete their squad`;
  return null;
}

// Why this trade cannot happen right now, or null.
export function tradeProblem(s, t) {
  const { tradesMax } = s.settings;
  if (!stillOwned(s, t)) return 'A player in this deal has moved';
  for (const id of [t.from, t.to]) if (tradesUsed(s, id) >= tradesMax) return `${teamOf(s, id).short} have used all ${tradesMax} trades`;
  return sideProblem(s, t.from, t.give, t.get, t.cash) || sideProblem(s, t.to, t.get, t.give, -t.cash);
}
const requirePossible = (s, t) => {
  const problem = tradeProblem(s, t);
  if (problem) fail(problem);
};

export function listPlayer(s, teamId, { playerId, want }) {
  requireTrading(s);
  const p = playerOf(s, playerId);
  if (p.soldTo !== teamId) fail('You can only list your own players');
  s.listings ||= {};
  if (!want) {
    delete s.listings[p.id];
    return;
  }
  if (!WANTS.includes(want)) fail('Choose cash, swap or either');
  s.listings[p.id] = { teamId, want };
  note(s, 'trade', `${teamOf(s, teamId).short} put ${p.name} up for trade (${want === 'either' ? 'cash or swap' : want})`);
}

export function offerTrade(s, teamId, { to, give = [], get = [], cash = 0 }) {
  requireTrading(s);
  if (to === teamId) fail('Choose another team');
  teamOf(s, to);
  for (const ids of [give, get]) {
    if (!Array.isArray(ids) || ids.length > MAX_PLAYERS) fail(`At most ${MAX_PLAYERS} players on each side`);
    if (new Set(ids).size !== ids.length) fail('A player is in the deal twice');
  }
  if (!Number.isInteger(cash) || Math.abs(cash) > 1000000) fail('Cash must be a whole number of lakh');
  if (!give.length && !get.length) fail('Add at least one player');
  if ((!give.length && cash <= 0) || (!get.length && cash >= 0)) fail('Both teams must give something');
  s.trades ||= [];
  if (s.trades.filter((t) => isOpen(t) && t.from === teamId).length >= MAX_OPEN)
    fail(`You already have ${MAX_OPEN} offers waiting. Withdraw one first.`);
  const t = { id: randomUUID().slice(0, 8), from: teamId, to, give: [...give], get: [...get], cash, status: 'offered', at: Date.now() };
  requirePossible(s, t);
  s.trades.push(t);
  return t;
}

function tradeIn(s, id, statuses, message) {
  const t = (s.trades || []).find((x) => x.id === id) || fail('That trade no longer exists');
  if (!statuses.includes(t.status)) fail(message);
  return t;
}

export function answerTrade(s, teamId, { id, accept }) {
  requireTrading(s);
  const t = tradeIn(s, id, ['offered'], 'This offer is no longer open');
  if (t.to !== teamId) fail('This offer is not for you');
  if (accept) requirePossible(s, t);
  t.status = accept ? 'accepted' : 'declined';
}

// Either team may step back until the host has approved.
export function withdrawTrade(s, teamId, { id }) {
  const t = tradeIn(s, id, ['offered', 'accepted'], 'It is too late to withdraw this trade');
  if (t.from !== teamId && !(t.to === teamId && t.status === 'accepted')) fail('This is not your offer');
  t.status = 'withdrawn';
}

// An approved trade is carried out by settleTrades: at once, or when the player on the block is done.
export function approveTrade(s, { id, approve }) {
  requireTrading(s);
  const t = tradeIn(s, id, approve ? ['accepted'] : ['accepted', 'approved'], 'This trade is not waiting for you');
  if (!approve) {
    Object.assign(t, { status: 'cancelled', reason: 'The host said no' });
    return;
  }
  const mine = [...t.give, ...t.get];
  if (s.trades.some((x) => x.status === 'approved' && [...x.give, ...x.get].some((p) => mine.includes(p))))
    fail('A player in this deal is in another approved trade');
  requirePossible(s, t);
  t.status = 'approved';
}

// Moves the players and the cash, or puts them back.
function move(s, t, back = false) {
  const priceOf = (ids) => ids.reduce((n, id) => n + playerOf(s, id).price, 0);
  // Cancels out the prices that change hands, so each purse changes by the cash alone.
  const shift = (priceOf(t.get) - priceOf(t.give) - t.cash) * (back ? -1 : 1);
  const from = teamOf(s, t.from);
  const to = teamOf(s, t.to);
  from.tradeAdjust = (from.tradeAdjust || 0) + shift;
  to.tradeAdjust = (to.tradeAdjust || 0) - shift;
  if (!back) t.before = {};
  const hand = (ids, owner, next) => {
    for (const id of ids) {
      const p = playerOf(s, id);
      if (back) Object.assign(p, { soldTo: owner.id, ...t.before[id] });
      else {
        t.before[id] = { trade: p.trade || null, tradedFrom: p.tradedFrom || null };
        Object.assign(p, { soldTo: next.id, trade: t.id, tradedFrom: owner.short });
      }
    }
  };
  hand(t.give, from, to);
  hand(t.get, to, from);
  s.playersRev++;
}

export function undoTrade(s, { id }) {
  if (!RUNNING.includes(s.phase)) fail('Reopen the auction to undo a trade');
  if (s.current) fail('Wait until the player on the block is done');
  const t = tradeIn(s, id, ['done'], 'This trade did not happen');
  if ([...t.give, ...t.get].some((p) => playerOf(s, p).trade !== t.id))
    fail('A player in this deal was traded again. Undo that trade first.');
  const problem = sideProblem(s, t.from, t.get, t.give, -t.cash) || sideProblem(s, t.to, t.give, t.get, t.cash);
  if (problem) fail(problem);
  move(s, t, true);
  t.status = 'undone';
  note(s, 'trade', `Trade undone: ${describe(s, t)}`);
}

// Runs after every change to the auction. Carries out approved trades once nobody is on the block, and
// clears offers and listings that no longer make sense.
export function settleTrades(s) {
  s.trades ||= [];
  s.listings ||= {};
  const over = !RUNNING.includes(s.phase);
  const off = !s.settings.tradesEnabled;
  const cancel = (t, reason) => Object.assign(t, { status: 'cancelled', reason });
  if (!s.current && !off)
    for (const t of s.trades.filter((x) => x.status === 'approved')) {
      const problem = tradeProblem(s, t);
      if (problem) {
        cancel(t, problem);
        note(s, 'trade', `Trade cancelled: ${problem}`);
      } else {
        move(s, t);
        Object.assign(t, { status: 'done', doneAt: Date.now() });
        note(s, 'trade', `TRADE: ${describe(s, t)}`);
      }
    }
  for (const t of s.trades.filter(isOpen)) {
    if (off) cancel(t, 'Trading was turned off');
    else if (over) cancel(t, 'The auction is over');
    else if (!stillOwned(s, t)) cancel(t, 'A player in this deal has moved');
  }
  for (const [id, l] of Object.entries(s.listings)) if (off || over || !owns(s, l.teamId, id)) delete s.listings[id];
  // Keep the saved auction small: forget old offers that led nowhere.
  const dead = s.trades.filter((t) => ['declined', 'withdrawn', 'cancelled'].includes(t.status));
  if (dead.length > 40) s.trades = s.trades.filter((t) => !dead.slice(0, -40).includes(t));
}

// Offers are private to the two teams and the host; finished trades are public.
export const visibleTrades = (s, { host, teamId } = {}) =>
  (s.trades || [])
    .filter((t) => host || t.status === 'done' || t.status === 'undone' || t.from === teamId || t.to === teamId)
    .map(({ before: _before, ...t }) => ({ ...t, problem: isOpen(t) ? tradeProblem(s, t) : null }));
