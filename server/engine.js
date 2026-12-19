// Pure auction rules. Every function takes the session state and mutates it.
// Money is always an integer number of lakhs (100 = 1 Cr).
import { randomInt, randomUUID } from 'node:crypto';
import { FRANCHISES, DEFAULT_SETS, defaultPlayers } from './seed.js';

export class RuleError extends Error {}
const fail = (msg) => {
  throw new RuleError(msg);
};

export const ROLES = ['BAT', 'BOWL', 'AR', 'WK'];

export const DEFAULT_SETTINGS = {
  purse: 12000,
  squadMin: 18,
  squadMax: 25,
  overseasMax: 8,
  roleMin: { BAT: 4, BOWL: 4, AR: 2, WK: 2 },
  bidSeconds: 15,
  firstBidSeconds: 20,
  rtmSeconds: 20,
  autoNext: true,
  nextDelay: 6,
  // [upTo, step]: below "upTo" the bid rises by "step"
  increments: [
    [100, 5],
    [200, 10],
    [500, 20],
    [null, 25],
  ],
  retentionEnabled: true,
  rtmEnabled: true,
  maxRetain: 6,
  maxRetainCapped: 5,
  maxRetainUncapped: 2,
  cappedSlabs: [1800, 1400, 1100, 1800, 1400],
  uncappedSlab: 400,
  maxReturns: 1,
  tradesEnabled: true,
  tradesMax: 3, // per team
};

export function money(l) {
  return l >= 100 ? `₹${+(l / 100).toFixed(2)} Cr` : `₹${l} L`;
}

export function newCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 5 }, () => chars[randomInt(chars.length)]).join('');
}
export const newPin = () => String(randomInt(10000)).padStart(4, '0');

export function createSession({ name, teams = [] } = {}) {
  const s = {
    version: 1,
    id: randomUUID(),
    code: newCode(),
    name: String(name || 'Weekend Auction').slice(0, 60),
    createdAt: Date.now(),
    hostPin: newPin(),
    settings: structuredClone(DEFAULT_SETTINGS),
    phase: 'lobby',
    paused: false,
    teams: [],
    sets: structuredClone(DEFAULT_SETS),
    players: defaultPlayers().map((p) => ({ ...p, status: 'pool', soldTo: null, price: 0, returns: 0 })),
    setIndex: 0,
    queue: [],
    current: null,
    last: null,
    undo: null,
    nextAt: null,
    log: [],
    playersRev: 1,
  };
  for (const code of teams) addTeam(s, { franchise: code });
  return s;
}

export function note(s, type, text, extra = {}) {
  s.log.push({ at: Date.now(), type, text, ...extra });
}

const team = (s, id) => s.teams.find((t) => t.id === id) || fail('Team not found');
const player = (s, id) => s.players.find((p) => p.id === id) || fail('Player not found');
export const squadOf = (s, teamId) => s.players.filter((p) => p.soldTo === teamId);
// What the squad cost. A trade moves players but only the agreed cash, so `tradeAdjust` balances the prices that moved.
export const spent = (s, teamId) => squadOf(s, teamId).reduce((n, p) => n + p.price, 0) - (team(s, teamId).tradeAdjust || 0);
export const remaining = (s, teamId) => team(s, teamId).purse - spent(s, teamId);

// ---------- setup ----------

export function addTeam(s, { franchise = '', name, color } = {}) {
  if (s.teams.length >= 10) fail('Maximum 10 teams');
  const f = FRANCHISES.find((x) => x.code === franchise);
  if (f && s.teams.some((t) => t.franchise === f.code)) fail(`${f.code} is already taken`);
  const label = String(name || f?.name || `Team ${s.teams.length + 1}`).slice(0, 40);
  const t = {
    id: randomUUID().slice(0, 8),
    franchise: f?.code || '',
    name: label,
    short:
      f?.code ||
      label
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 4)
        .toUpperCase(),
    color: color || f?.color || '#94a3b8',
    pin: newPin(),
    purse: s.settings.purse,
    rtmLeft: 0,
    locked: false,
  };
  s.teams.push(t);
  return t;
}

export function updateTeam(s, id, patch) {
  const t = team(s, id);
  if (patch.name) t.name = String(patch.name).slice(0, 40);
  if (patch.short) t.short = String(patch.short).slice(0, 5).toUpperCase();
  if (/^#[0-9a-f]{6}$/i.test(patch.color || '')) t.color = patch.color;
  if (/^\d{4,8}$/.test(patch.pin || '')) t.pin = patch.pin;
  if (patch.purse !== undefined) {
    const purse = int(patch.purse, 0, 1000000, 'Purse');
    if (purse < spent(s, id)) fail('Purse is below what the team has already spent');
    t.purse = purse;
  }
  if (patch.rtmLeft !== undefined) t.rtmLeft = int(patch.rtmLeft, 0, 10, 'RTM cards');
}

export function removeTeam(s, id) {
  requirePhase(s, 'lobby');
  team(s, id);
  s.teams = s.teams.filter((t) => t.id !== id);
}

function int(v, min, max, label) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) fail(`${label} must be a whole number from ${min} to ${max}`);
  return n;
}

export function updateSettings(s, patch) {
  const next = structuredClone(s.settings);
  const ranges = {
    purse: [100, 1000000],
    squadMin: [0, 40],
    squadMax: [1, 40],
    overseasMax: [0, 40],
    bidSeconds: [3, 600],
    firstBidSeconds: [3, 600],
    rtmSeconds: [5, 600],
    nextDelay: [2, 60],
    maxRetain: [0, 10],
    maxRetainCapped: [0, 10],
    maxRetainUncapped: [0, 10],
    uncappedSlab: [0, 100000],
    maxReturns: [0, 10],
    tradesMax: [0, 20],
  };
  for (const [k, [min, max]] of Object.entries(ranges)) {
    if (patch[k] !== undefined) next[k] = int(patch[k], min, max, k);
  }
  for (const k of ['autoNext', 'retentionEnabled', 'rtmEnabled', 'tradesEnabled']) {
    if (patch[k] !== undefined) next[k] = !!patch[k];
  }
  if (patch.roleMin) for (const r of ROLES) next.roleMin[r] = int(patch.roleMin[r] ?? next.roleMin[r], 0, 20, `${r} minimum`);
  if (patch.cappedSlabs) next.cappedSlabs = patch.cappedSlabs.map((v) => int(v, 0, 100000, 'Retention slab'));
  if (patch.increments) {
    const inc = patch.increments.map(([upTo, step]) => [
      upTo === null || upTo === '' ? null : int(upTo, 1, 1000000, 'Bid step limit'),
      int(step, 1, 10000, 'Bid step'),
    ]);
    if (!inc.length || inc.at(-1)[0] !== null) fail('The last bid step must have no upper limit');
    next.increments = inc;
  }
  if (next.squadMin > next.squadMax) fail('Minimum squad cannot exceed maximum squad');
  const purseChanged = next.purse !== s.settings.purse;
  s.settings = next;
  if (purseChanged) {
    requirePhase(s, 'lobby', 'retention');
    for (const t of s.teams) t.purse = next.purse;
  }
}

const touch = (s) => {
  s.playersRev++;
};

export function savePlayer(s, data) {
  const fields = {};
  if (data.name !== undefined) fields.name = String(data.name).trim().slice(0, 60) || fail('Name is required');
  if (data.role !== undefined) fields.role = ROLES.includes(data.role) ? data.role : fail('Role must be BAT, BOWL, AR or WK');
  if (data.base !== undefined) fields.base = int(data.base, 1, 100000, 'Base price');
  if (data.set !== undefined) fields.set = s.sets.some((x) => x.id === data.set) ? data.set : fail('Unknown set');
  if (data.team !== undefined) fields.team = String(data.team).toUpperCase().slice(0, 5);
  if (data.img !== undefined) {
    const img = String(data.img).trim();
    if (img && !/^https?:\/\//i.test(img)) fail('Photo must be an http(s) link');
    fields.img = img;
  }
  if (data.overseas !== undefined) fields.overseas = !!data.overseas;
  if (data.capped !== undefined) fields.capped = !!data.capped;

  let p;
  if (data.id) {
    p = player(s, data.id);
    const moved = fields.set !== undefined && fields.set !== p.set;
    Object.assign(p, fields);
    if (moved) requeue(s, p);
  } else {
    if (!fields.name) fail('Name is required');
    const n = Math.max(0, ...s.players.map((x) => Number(x.id.slice(1)) || 0)) + 1;
    p = {
      id: `p${n}`,
      role: 'BAT',
      base: 30,
      set: s.sets[0].id,
      team: '',
      img: '',
      overseas: false,
      capped: true,
      ...fields,
      status: 'pool',
      soldTo: null,
      price: 0,
      returns: 0,
    };
    s.players.push(p);
    if (s.sets[s.setIndex]?.id === p.set) s.queue.push(p.id);
  }
  touch(s);
  return p;
}

// After a move between sets: leave the running set's queue, or join it at a random place.
function requeue(s, p) {
  if (s.phase !== 'live' || s.current?.playerId === p.id) return;
  s.queue = s.queue.filter((id) => id !== p.id);
  if (p.status === 'pool' && s.sets[s.setIndex]?.id === p.set) s.queue.splice(randomInt(s.queue.length + 1), 0, p.id);
}

export function deletePlayer(s, id) {
  const p = player(s, id);
  if (s.current?.playerId === id) fail('This player is on the block');
  if (p.soldTo) fail('Cancel the sale before deleting this player');
  s.players = s.players.filter((x) => x.id !== id);
  s.queue = s.queue.filter((x) => x !== id);
  touch(s);
}

export function bulkPlayers(s, { ids, set, base, status }) {
  for (const id of ids) {
    const p = player(s, id);
    if (set !== undefined || base !== undefined) savePlayer(s, { id, set, base });
    if (status === 'withdrawn' && p.status === 'pool' && s.current?.playerId !== id)
      Object.assign(p, { status: 'withdrawn', excluded: true });
    if (status === 'pool' && (p.status === 'withdrawn' || p.status === 'skipped')) Object.assign(p, { status: 'pool', excluded: false });
  }
  touch(s);
}

// Chooses who goes under the hammer. Retained and already sold players are not affected.
export function selectPool(s, ids) {
  requirePhase(s, 'lobby', 'retention');
  if (!Array.isArray(ids) || !ids.length) fail('Select at least one player');
  const chosen = new Set(ids);
  for (const p of s.players) {
    p.excluded = !chosen.has(p.id);
    if (p.status === 'pool' || p.status === 'withdrawn') p.status = p.excluded ? 'withdrawn' : 'pool';
  }
  note(s, 'host', `Auction pool set to ${s.players.filter((p) => p.status === 'pool').length} players`);
  touch(s);
}

export function saveSets(s, sets) {
  requirePhase(s, 'lobby', 'retention');
  const clean = sets.map((x) => ({
    id: String(x.id || randomUUID().slice(0, 6)),
    name:
      String(x.name || '')
        .trim()
        .slice(0, 40) || fail('Set name is required'),
  }));
  if (!clean.length) fail('At least one set is required');
  s.sets = clean;
  for (const p of s.players) if (!clean.some((x) => x.id === p.set)) p.set = clean.at(-1).id;
  touch(s);
}

function requirePhase(s, ...phases) {
  if (!phases.includes(s.phase)) fail(`Not allowed during the ${s.phase} stage`);
}

// ---------- retention ----------

export function openRetention(s) {
  requirePhase(s, 'lobby');
  if (s.teams.length < 2) fail('Add at least 2 teams');
  if (!s.settings.retentionEnabled) return startAuction(s);
  s.phase = 'retention';
  for (const t of s.teams) t.rtmLeft = s.settings.rtmEnabled && t.franchise ? s.settings.maxRetain : 0;
  note(s, 'phase', 'Retention window is open');
}

export function retentionPrices(s, ids) {
  const { cappedSlabs, uncappedSlab } = s.settings;
  let capped = 0;
  return ids.map((id) => (player(s, id).capped ? (cappedSlabs[capped++] ?? cappedSlabs.at(-1) ?? 0) : uncappedSlab));
}

export function setRetentions(s, teamId, ids) {
  requirePhase(s, 'retention');
  const t = team(s, teamId);
  const st = s.settings;
  if (new Set(ids).size !== ids.length) fail('Duplicate player');
  const picks = ids.map((id) => player(s, id));
  for (const p of picks) {
    if (!t.franchise || p.team !== t.franchise) fail(`${p.name} was not in your squad`);
    if (p.soldTo && p.soldTo !== teamId) fail(`${p.name} is already taken`);
  }
  const overseas = picks.filter((p) => p.overseas).length;
  if (picks.length > st.maxRetain) fail(`You can retain at most ${st.maxRetain}`);
  if (picks.filter((p) => p.capped).length > st.maxRetainCapped) fail(`At most ${st.maxRetainCapped} capped players`);
  if (picks.filter((p) => !p.capped).length > st.maxRetainUncapped) fail(`At most ${st.maxRetainUncapped} uncapped players`);
  if (picks.length > st.squadMax || overseas > st.overseasMax) fail('Retentions break the squad limits');
  const prices = retentionPrices(s, ids);
  if (prices.reduce((a, b) => a + b, 0) > t.purse) fail('Not enough purse for these retentions');

  for (const p of squadOf(s, teamId))
    Object.assign(p, { status: p.excluded ? 'withdrawn' : 'pool', soldTo: null, price: 0, via: undefined });
  picks.forEach((p, i) => Object.assign(p, { status: 'retained', soldTo: teamId, price: prices[i], via: 'retained' }));
  t.rtmLeft = st.rtmEnabled && t.franchise ? Math.max(0, st.maxRetain - picks.length) : 0;
  touch(s);
}

export function lockRetention(s, teamId, locked) {
  requirePhase(s, 'retention');
  const t = team(s, teamId);
  t.locked = !!locked;
  if (locked) {
    if (!squadOf(s, teamId).length) t.rtmLeft = s.settings.rtmEnabled && t.franchise ? s.settings.maxRetain : 0;
    note(s, 'retention', `${t.name} locked ${squadOf(s, teamId).length} retention(s)`);
  }
}

// ---------- auction flow ----------

export function startAuction(s) {
  requirePhase(s, 'lobby', 'retention');
  if (s.teams.length < 2) fail('Add at least 2 teams');
  if (s.phase === 'lobby') for (const t of s.teams) t.rtmLeft = s.settings.rtmEnabled && t.franchise ? s.settings.maxRetain : 0;
  else
    for (const t of s.teams)
      if (!t.locked && !squadOf(s, t.id).length && s.settings.rtmEnabled && t.franchise) t.rtmLeft = s.settings.maxRetain;
  s.phase = 'live';
  s.paused = false;
  s.setIndex = 0;
  s.queue = [];
  note(s, 'phase', 'The auction has started');
  fillQueue(s);
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const poolOfSet = (s, setId) => s.players.filter((p) => p.set === setId && p.status === 'pool').map((p) => p.id);

function fillQueue(s) {
  s.queue = s.queue.filter((id) => s.players.some((p) => p.id === id && p.status === 'pool'));
  while (!s.queue.length && s.setIndex < s.sets.length) {
    s.queue = shuffle(poolOfSet(s, s.sets[s.setIndex].id));
    if (!s.queue.length) s.setIndex++;
    else note(s, 'set', `Set: ${s.sets[s.setIndex].name}`);
  }
  // The host may have jumped ahead: go back for any set that was passed over.
  if (!s.queue.length) {
    const i = s.sets.findIndex((x) => poolOfSet(s, x.id).length);
    if (i >= 0) {
      s.setIndex = i;
      fillQueue(s);
    }
  }
}

// Takes a player nobody has bid on off the block. They stay in the pool, so their set
// brings them up again later.
function clearUnbid(s) {
  if (!s.current) return false;
  if (s.current.history.length || s.current.stage !== 'bidding') fail('Sell or skip the current player first');
  s.current = null;
  touch(s);
  return true;
}

// Jumping while a player is on the block brings up the new set's first player straight away.
export function chooseSet(s, setId, now = Date.now()) {
  requirePhase(s, 'live', 'accel_select');
  const i = s.sets.findIndex((x) => x.id === setId);
  if (i < 0) fail('Unknown set');
  if (!poolOfSet(s, setId).length) fail('No players left in that set');
  const replace = clearUnbid(s);
  s.setIndex = i;
  s.queue = shuffle(poolOfSet(s, setId));
  s.phase = 'live';
  note(s, 'set', `Set: ${s.sets[i].name}`);
  if (replace) putOnBlock(s, s.queue.shift(), now);
}

export function nextPlayer(s, now = Date.now()) {
  requirePhase(s, 'live');
  if (s.current) fail('A player is already on the block');
  fillQueue(s);
  s.nextAt = null;
  s.last = null;
  const id = s.queue.shift();
  if (!id) {
    s.phase = 'accel_select';
    note(s, 'phase', 'All sets are done. Choose unsold players for the accelerated round, or finish.');
    return;
  }
  putOnBlock(s, id, now);
  s.paused = false;
}

function putOnBlock(s, playerId, now) {
  s.current = {
    playerId,
    bid: 0,
    bidder: null,
    history: [],
    stage: 'bidding',
    deadline: now + s.settings.firstBidSeconds * 1000,
    remaining: s.paused ? s.settings.firstBidSeconds * 1000 : null,
  };
  s.nextAt = null;
  s.last = null;
  touch(s);
}

export function increment(s, bid) {
  return s.settings.increments.find(([upTo]) => upTo === null || bid < upTo)[1];
}

export function nextBid(s) {
  const c = s.current;
  if (!c) return 0;
  return c.bidder ? c.bid + increment(s, c.bid) : player(s, c.playerId).base;
}

// Returns null when the team may pay `amount` for the player, otherwise the reason.
export function blockReason(s, teamId, p, amount) {
  const st = s.settings;
  const squad = squadOf(s, teamId);
  if (squad.length >= st.squadMax) return 'Squad is full';
  if (p.overseas && squad.filter((x) => x.overseas).length >= st.overseasMax) return 'Overseas limit reached';
  const have = Object.fromEntries(ROLES.map((r) => [r, squad.filter((x) => x.role === r).length]));
  have[p.role]++;
  const rolesNeeded = ROLES.reduce((n, r) => n + Math.max(0, st.roleMin[r] - have[r]), 0);
  const slotsAfter = st.squadMax - squad.length - 1;
  if (rolesNeeded > slotsAfter) return 'Remaining slots are needed for other roles';
  const stillToBuy = Math.max(st.squadMin - squad.length - 1, rolesNeeded, 0);
  const reserve = stillToBuy * cheapestBase(s, p.id);
  if (amount > remaining(s, teamId) - reserve) {
    return reserve ? `Must keep ${money(reserve)} to complete the squad` : 'Not enough purse';
  }
  return null;
}

export function cheapestBase(s, exceptId) {
  let min = Infinity;
  for (const p of s.players) if (p.id !== exceptId && (p.status === 'pool' || p.status === 'unsold') && p.base < min) min = p.base;
  return min === Infinity ? 0 : min;
}

function requireRunning(s) {
  requirePhase(s, 'live');
  if (!s.current) fail('No player on the block');
  if (s.paused) fail('The auction is paused');
}

// `amount` is what the bidder saw on the button; a stale tap is rejected, never silently raised.
export function placeBid(s, teamId, amount, now = Date.now()) {
  requireRunning(s);
  const c = s.current;
  if (c.stage !== 'bidding') fail('Bidding is closed for this player');
  if (c.bidder === teamId) fail('You already hold the highest bid');
  const price = nextBid(s);
  if (amount !== price) fail('The price moved. Tap again.');
  const reason = blockReason(s, teamId, player(s, c.playerId), price);
  if (reason) fail(reason);
  s.undo = null;
  c.history.push({ teamId, amount: price, at: now });
  c.bid = price;
  c.bidder = teamId;
  c.deadline = now + s.settings.bidSeconds * 1000;
  note(s, 'bid', `${team(s, teamId).short} bid ${money(price)} for ${player(s, c.playerId).name}`, {
    teamId,
    playerId: c.playerId,
    amount: price,
  });
}

export function undoBid(s, now = Date.now()) {
  requirePhase(s, 'live');
  const c = s.current;
  if (!c || c.stage !== 'bidding' || !c.history.length) fail('No bid to undo');
  const gone = c.history.pop();
  const prev = c.history.at(-1);
  c.bid = prev?.amount || 0;
  c.bidder = prev?.teamId || null;
  c.deadline = now + s.settings.bidSeconds * 1000;
  if (s.paused) c.remaining = s.settings.bidSeconds * 1000;
  note(s, 'host', `Host removed ${team(s, gone.teamId).short}'s bid of ${money(gone.amount)}`);
}

export function pause(s, now = Date.now()) {
  if (s.paused) return;
  requirePhase(s, 'live');
  s.paused = true;
  s.nextAt = null;
  if (s.current) s.current.remaining = Math.max(3000, s.current.deadline - now);
  note(s, 'host', 'Auction paused');
}

export function resume(s, now = Date.now()) {
  requirePhase(s, 'live');
  if (!s.paused) return;
  s.paused = false;
  if (s.current) {
    s.current.deadline = now + (s.current.remaining ?? s.settings.bidSeconds * 1000);
    s.current.remaining = null;
  }
  note(s, 'host', 'Auction resumed');
}

// Called when the bidding clock runs out, or when the host hammers early.
export function hammer(s, now = Date.now()) {
  requirePhase(s, 'live');
  const c = s.current || fail('No player on the block');
  if (c.stage === 'rtm_offer') return rtmDecline(s, now);
  if (c.stage === 'rtm_raise') return rtmRaise(s, c.bidder, c.bid, now);
  if (c.stage === 'rtm_match') return rtmDecline(s, now);
  const p = player(s, c.playerId);
  if (!c.bidder) return unsold(s, now);

  if (s.settings.rtmEnabled && p.team) {
    const holder = s.teams.find((t) => t.franchise === p.team);
    if (holder && holder.id !== c.bidder && holder.rtmLeft > 0 && !blockReason(s, holder.id, p, c.bid)) {
      c.stage = 'rtm_offer';
      c.rtm = holder.id;
      setClock(s, s.settings.rtmSeconds, now);
      note(s, 'rtm', `${holder.short} can use Right To Match on ${p.name} at ${money(c.bid)}`);
      return;
    }
  }
  sell(s, c.bidder, c.bid, 'auction', now);
}

function setClock(s, seconds, now) {
  s.current.deadline = now + seconds * 1000;
  if (s.paused) s.current.remaining = seconds * 1000;
}

export function rtmUse(s, teamId, now = Date.now()) {
  requireRunning(s);
  const c = s.current;
  if (c.stage !== 'rtm_offer' || c.rtm !== teamId) fail('No RTM decision is waiting for you');
  c.stage = 'rtm_raise';
  setClock(s, s.settings.rtmSeconds, now);
  note(s, 'rtm', `${team(s, teamId).short} are using RTM. ${team(s, c.bidder).short} may make one final bid.`);
}

// The highest bidder's single final raise (amount equal to the current bid means "no raise").
export function rtmRaise(s, teamId, amount, now = Date.now()) {
  requirePhase(s, 'live');
  const c = s.current;
  if (c?.stage !== 'rtm_raise' || c.bidder !== teamId) fail('No final bid is waiting for you');
  const p = player(s, c.playerId);
  if (!Number.isInteger(amount) || amount < c.bid) fail('Final bid cannot be lower than the current bid');
  if (amount > c.bid) {
    const reason = blockReason(s, teamId, p, amount);
    if (reason) fail(reason);
    c.bid = amount;
    c.history.push({ teamId, amount, at: now });
    note(s, 'rtm', `${team(s, teamId).short} set the final price at ${money(amount)}`);
  }
  if (blockReason(s, c.rtm, p, c.bid)) return sell(s, c.bidder, c.bid, 'auction', now);
  c.stage = 'rtm_match';
  setClock(s, s.settings.rtmSeconds, now);
}

export function finalBid(s, teamId, amount, now = Date.now()) {
  requireRunning(s);
  rtmRaise(s, teamId, amount, now);
}

export function rtmMatch(s, teamId, now = Date.now()) {
  requireRunning(s);
  const c = s.current;
  if (c.stage !== 'rtm_match' || c.rtm !== teamId) fail('Nothing to match');
  team(s, teamId).rtmLeft--;
  sell(s, teamId, c.bid, 'rtm', now);
}

export function rtmDecline(s, now = Date.now()) {
  const c = s.current;
  if (!c || !['rtm_offer', 'rtm_match'].includes(c.stage)) fail('No RTM decision is waiting');
  sell(s, c.bidder, c.bid, 'auction', now);
}

function sell(s, teamId, price, via, now) {
  const p = player(s, s.current.playerId);
  Object.assign(p, { status: 'sold', soldTo: teamId, price, via });
  s.last = { playerId: p.id, result: 'sold', teamId, price, via, at: now };
  s.undo = { playerId: p.id, type: 'sale' };
  note(s, 'sold', `SOLD: ${p.name} to ${team(s, teamId).name} for ${money(price)}${via === 'rtm' ? ' (RTM)' : ''}`, {
    teamId,
    playerId: p.id,
    amount: price,
  });
  clearBlock(s, now);
}

function unsold(s, now) {
  const p = player(s, s.current.playerId);
  p.status = 'unsold';
  s.last = { playerId: p.id, result: 'unsold', at: now };
  s.undo = { playerId: p.id, type: 'unsold' };
  note(s, 'unsold', `UNSOLD: ${p.name}`, { playerId: p.id });
  clearBlock(s, now);
}

function clearBlock(s, now) {
  s.current = null;
  s.nextAt = s.settings.autoNext && !s.paused ? now + s.settings.nextDelay * 1000 : null;
  touch(s);
}

// Sets the player on the block aside. Any bids on them are dropped.
export function skip(s, now = Date.now()) {
  requirePhase(s, 'live');
  if (!s.current) fail('No player on the block');
  const p = player(s, s.current.playerId);
  p.status = 'skipped';
  s.last = { playerId: p.id, result: 'skipped', at: now };
  s.undo = { playerId: p.id, type: 'skip' };
  note(s, 'host', `Skipped: ${p.name}`, { playerId: p.id });
  clearBlock(s, now);
}

function reverse(s, p) {
  if (!['sold', 'unsold', 'skipped'].includes(p.status)) fail('Nothing to undo for this player');
  if (p.trade) fail(`${p.name} was traded. Undo the trade first.`);
  if (p.via === 'rtm') team(s, p.soldTo).rtmLeft++;
  Object.assign(p, { status: 'pool', soldTo: null, price: 0, via: undefined });
  if (s.last?.playerId === p.id) s.last = null;
  if (s.undo?.playerId === p.id) s.undo = null;
  s.queue = s.queue.filter((id) => id !== p.id);
  touch(s);
}

// Puts a sold, unsold or skipped player back. They go on the block at once if nobody has
// bid on the current player, otherwise they are next in line.
export function bringBack(s, playerId, now = Date.now()) {
  requirePhase(s, 'live', 'accel_select');
  const p = player(s, playerId);
  reverse(s, p);
  note(s, 'host', `Host brought ${p.name} back`);
  if (s.phase === 'accel_select') {
    s.phase = 'live';
    s.paused = false;
  }
  const c = s.current;
  if (c && (c.history.length || c.stage !== 'bidding')) {
    s.queue.unshift(p.id);
    return;
  }
  if (c) s.queue.unshift(c.playerId);
  putOnBlock(s, p.id, now);
}

// Cancels a result from the squad list: the player waits at the front of the queue.
export function cancelResult(s, playerId) {
  requirePhase(s, 'live', 'accel_select', 'finished');
  const p = player(s, playerId);
  reverse(s, p);
  note(s, 'host', `Host cancelled the result for ${p.name}`);
  s.queue.unshift(p.id);
  s.nextAt = null;
  if (s.phase !== 'live') {
    s.phase = 'live';
    s.paused = true;
  }
}

// One "Undo" button: the last bid if there is one, otherwise the last sale, unsold or skip.
export function undoLast(s, now = Date.now()) {
  requirePhase(s, 'live');
  if (s.current?.history.length && s.current.stage === 'bidding') return undoBid(s, now);
  if (!s.undo) fail('Nothing to undo');
  const { playerId, type } = s.undo;
  if (type !== 'skip') pause(s, now); // give the host a moment before bidding reopens
  bringBack(s, playerId, now);
}

// Brings chosen unsold players back in an accelerated round.
export function startAccelerated(s, { ids, discount = 0 }) {
  requirePhase(s, 'accel_select', 'live');
  if (s.current) fail('Finish the current player first');
  const picks = ids.map((id) => player(s, id)).filter((p) => p.status === 'unsold' && p.returns < s.settings.maxReturns);
  if (!picks.length) fail('None of those players can return');
  const pct = int(discount, 0, 90, 'Discount');
  let set = s.sets.find((x) => x.id === 'accel');
  if (!set) s.sets.push((set = { id: 'accel', name: 'Accelerated' }));
  for (const p of picks) {
    p.status = 'pool';
    p.returns++;
    p.set = 'accel';
    p.base = Math.max(1, Math.round((p.base * (100 - pct)) / 100));
  }
  s.sets = [...s.sets.filter((x) => x.id !== 'accel'), set];
  s.setIndex = s.sets.length - 1;
  s.queue = shuffle(poolOfSet(s, 'accel'));
  s.phase = 'live';
  s.paused = false;
  note(s, 'phase', `Accelerated round: ${picks.length} player(s) return`);
  touch(s);
}

export function finish(s) {
  requirePhase(s, 'live', 'accel_select');
  clearUnbid(s);
  s.phase = 'finished';
  s.nextAt = null;
  note(s, 'phase', 'The auction is over');
}

export function reopen(s) {
  requirePhase(s, 'finished');
  s.phase = 'accel_select';
  note(s, 'phase', 'Auction reopened');
}

// Drives all clocks. Returns true when something changed.
export function tick(s, now = Date.now()) {
  if (s.phase !== 'live' || s.paused) return false;
  if (s.current && now >= s.current.deadline) {
    hammer(s, now);
    return true;
  }
  if (!s.current && s.nextAt && now >= s.nextAt) {
    nextPlayer(s, now);
    return true;
  }
  return false;
}

// After a crash or restart, freeze clocks so nobody loses a player while the app was down.
export function recover(s) {
  if (s.phase !== 'live') return;
  s.paused = true;
  s.nextAt = null;
  if (s.current) s.current.remaining = (s.current.stage === 'bidding' ? s.settings.bidSeconds : s.settings.rtmSeconds) * 1000;
}
