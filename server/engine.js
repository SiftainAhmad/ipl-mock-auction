// Pure auction rules. Every function takes the session state and mutates it.
// Money is always an integer number of lakhs (100 = 1 Cr).
import { randomInt, randomUUID } from 'node:crypto';
import { FRANCHISES, DEFAULT_SETS, PRESETS, defaultPlayers, orderSets } from './seed.js';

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
  bidSeconds: 10,
  firstBidSeconds: 12,
  rtmSeconds: 10,
  autoNext: true,
  nextDelay: 4,
  // [upTo, step]: below "upTo" the bid rises by "step"
  increments: [
    [100, 5],
    [200, 10],
    [500, 20],
    [null, 25],
  ],
  retentionEnabled: true,
  rtmEnabled: true,
  dropAlerts: false, // the host hears when a team goes offline and comes back
  maxRetain: 6,
  maxRetainCapped: 5,
  maxRetainUncapped: 2,
  cappedSlabs: [1800, 1400, 1100, 1800, 1400],
  uncappedSlab: 400,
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

export function createSession({ name, teams = [], preset = 'all' } = {}) {
  const s = {
    version: 1,
    id: randomUUID(),
    code: newCode(),
    name: String(name || 'Auction Room').slice(0, 60),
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
  applyPreset(s, preset);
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
    tradesMax: [0, 20],
  };
  for (const [k, [min, max]] of Object.entries(ranges)) {
    if (patch[k] !== undefined) next[k] = int(patch[k], min, max, k);
  }
  for (const k of ['autoNext', 'retentionEnabled', 'rtmEnabled', 'tradesEnabled', 'dropAlerts']) {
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

// Players and sets are frozen once the auction starts, so no set can be emptied by a stray tap.
function requireSetup(s) {
  if (!['lobby', 'retention'].includes(s.phase)) fail('Players and sets are locked once the auction starts');
}

export function savePlayer(s, data) {
  requireSetup(s);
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
    Object.assign(p, fields);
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
  }
  touch(s);
  return p;
}

export function deletePlayer(s, id) {
  requireSetup(s);
  const p = player(s, id);
  if (s.current?.playerId === id) fail('This player is on the block');
  if (p.soldTo) fail('Cancel the sale before deleting this player');
  s.players = s.players.filter((x) => x.id !== id);
  s.queue = s.queue.filter((x) => x !== id);
  touch(s);
}

export function bulkPlayers(s, { ids, set, base, status }) {
  requireSetup(s);
  for (const id of ids) {
    const p = player(s, id);
    if (set !== undefined || base !== undefined) savePlayer(s, { id, set, base });
    if (status === 'withdrawn' && p.status === 'pool' && s.current?.playerId !== id)
      Object.assign(p, { status: 'withdrawn', excluded: true, reserve: false });
    if (status === 'pool' && (p.status === 'withdrawn' || p.status === 'skipped'))
      Object.assign(p, { status: 'pool', excluded: false, reserve: false });
  }
  touch(s);
}

// Chooses who goes under the hammer. Retained and already sold players are not affected.
// Players left out are either out of this auction, or reserves: out of the main sets, but
// available to bring back in the accelerated rounds, after every unsold and skipped player.
export function selectPool(s, ids, { reserve = false, preset = 'custom' } = {}) {
  requirePhase(s, 'lobby', 'retention');
  if (!Array.isArray(ids) || !ids.length) fail('Select at least one player');
  const chosen = new Set(ids);
  for (const p of s.players) {
    p.excluded = !chosen.has(p.id);
    // Hand-picking keeps the reserves the host leaves unticked; a ready-made list sets them afresh.
    p.reserve = p.excluded && (reserve || (preset === 'custom' && !!p.reserve));
    if (p.status === 'pool' || p.status === 'withdrawn') p.status = p.excluded ? 'withdrawn' : 'pool';
  }
  s.preset = preset;
  const n = s.players.filter((p) => p.status === 'pool').length;
  note(s, 'host', preset === 'custom' ? `Auction pool set to ${n} players` : `${PRESETS[preset].name}: ${n} players in the auction`);
  touch(s);
}

export function applyPreset(s, id) {
  const preset = PRESETS[id];
  if (!preset) fail('Unknown player list');
  const sets = preset.sets && new Set(preset.sets);
  const ids = s.players.filter((p) => !sets || sets.has(p.home?.set || p.set)).map((p) => p.id);
  selectPool(s, ids, { reserve: !!sets, preset: id });
}

// Auctions saved before the order was fixed get it too, unless they have already started.
export function upgrade(s) {
  // The old one-step Undo remembered the last result as s.undo; Re-auction calls it s.previous.
  if (s.undo) {
    s.previous ??= s.undo.playerId;
    delete s.undo;
  }
  if (['lobby', 'retention'].includes(s.phase)) s.sets = orderSets(s.sets);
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
  // Sets only move forward. Players still in the pool once the sets are done (because the teams
  // voted to start the accelerated rounds early) appear in the accelerated pick list instead.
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

export function nextPlayer(s, now = Date.now()) {
  requirePhase(s, 'live');
  if (s.current) fail('A player is already on the block');
  fillQueue(s);
  s.nextAt = null;
  s.last = null;
  const id = s.queue.shift();
  if (!id) {
    openPicks(s);
    note(s, 'phase', 'All sets are done. Every team can now pick unsold players for an accelerated round.');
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

// Right To Match as the team holding it sees it before the hammer: null when RTM can never apply
// (RTM is off, the team has no franchise, or the player was not last with it); otherwise whether the
// team would be offered RTM if another team bought the player at `amount`, and if not, why.
// The hammer asks the same question, so the tag a team sees is what happens.
export function rtmCheck(s, teamId, p, amount) {
  const t = s.teams.find((x) => x.id === teamId);
  if (!s.settings.rtmEnabled || !t?.franchise || !p?.team || p.team !== t.franchise) return null;
  const why =
    t.rtmLeft <= 0
      ? 'No RTM cards left'
      : s.current?.playerId === p.id && s.current.bidder === teamId
        ? 'You lead'
        : blockReason(s, teamId, p, amount);
  return why ? { ok: false, why } : { ok: true };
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
    if (holder && rtmCheck(s, holder.id, p, c.bid)?.ok) {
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

// What the host may end by hand: a player nobody has bid on (unsold), or an RTM step. Once a bid
// stands, only the clock sells, so a host who also owns a team can't close bidding while leading.
export function hostHammer(s, now = Date.now()) {
  if (s.current?.stage === 'bidding' && s.current.bidder) fail('Once a bid is in, the clock decides the sale');
  return hammer(s, now);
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
  s.previous = p.id;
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
  s.previous = p.id;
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
  s.previous = p.id;
  note(s, 'host', `Skipped: ${p.name}`, { playerId: p.id });
  clearBlock(s, now);
}

function reverse(s, p) {
  if (!['sold', 'unsold', 'skipped'].includes(p.status)) fail('Nothing to undo for this player');
  if (p.trade) fail(`${p.name} was traded. Undo the trade first.`);
  if (p.via === 'rtm') team(s, p.soldTo).rtmLeft++;
  Object.assign(p, { status: 'pool', soldTo: null, price: 0, via: undefined });
  if (s.last?.playerId === p.id) s.last = null;
  if (s.previous === p.id) s.previous = null;
  s.queue = s.queue.filter((id) => id !== p.id);
  touch(s);
}

// Re-auction, for when a bid or RTM went wrong for someone. Both choices leave the auction
// paused, so the host resumes once everyone is ready.
function pauseFresh(s, now) {
  if (s.paused) s.current.remaining = s.settings.firstBidSeconds * 1000;
  else pause(s, now);
}

// Starts the player on the block again from the base price. Bids and any RTM step are dropped.
export function reauctionCurrent(s, now = Date.now()) {
  requirePhase(s, 'live');
  const c = s.current || fail('No player on the block');
  const p = player(s, c.playerId);
  note(s, 'host', `Re-auction: ${p.name} starts again from ${money(p.base)}`, { playerId: p.id });
  putOnBlock(s, p.id, now);
  pauseFresh(s, now);
}

// Cancels the previous player's sale, unsold or skip (money and RTM card back) and puts them on
// the block from the base price. Whoever was on the block waits at the front of the queue.
export function reauctionPrevious(s, now = Date.now()) {
  requirePhase(s, 'live', 'accel_select');
  const p = player(s, s.previous || fail('No previous player to bring back'));
  reverse(s, p);
  if (s.current) s.queue.unshift(s.current.playerId);
  s.phase = 'live';
  note(s, 'host', `Re-auction: ${p.name} is back from ${money(p.base)}`, { playerId: p.id });
  putOnBlock(s, p.id, now);
  pauseFresh(s, now);
}

// ---------- accelerated rounds ----------
// Once every set has been visited, each team ticks the unsold and skipped players it wants back.
// The host starts a round with everyone's ticks combined; rounds repeat as often as needed.
// Prices fall by round: full base, then 75%, then 50% from the third round on.

export const accelShare = (round) => (round <= 1 ? 1 : round === 2 ? 0.75 : 0.5);

// Rounded to 5 lakh below 1 crore and 10 lakh above, never under 20 lakh (or the player's own base).
export function accelPrice(base, round) {
  const raw = base * accelShare(round);
  const step = raw < 100 ? 5 : 10;
  return Math.min(base, Math.max(20, Math.round(raw / step) * step));
}

// Unsold, skipped, or never auctioned because the teams voted to move on early.
export const canReturn = (p) =>
  p.status === 'unsold' || p.status === 'skipped' || p.status === 'pool' || (p.status === 'withdrawn' && !!p.reserve);

function openPicks(s) {
  s.phase = 'accel_select';
  s.accel = { round: s.accel?.round || 0, picks: {} };
}

// A team's ticks replace its earlier ones; an empty list means "nobody, thanks".
export function pickAccelerated(s, teamId, ids) {
  requirePhase(s, 'accel_select');
  team(s, teamId);
  if (!Array.isArray(ids)) fail('Send a list of players');
  const wanted = [...new Set(ids)].map((id) => player(s, id));
  if (wanted.some((p) => !canReturn(p))) fail('Only unsold or skipped players can come back');
  s.accel ??= { round: 0, picks: {} };
  s.accel.picks[teamId] = wanted.map((p) => p.id);
}

export function startAccelerated(s, now = Date.now()) {
  requirePhase(s, 'accel_select');
  const chosen = new Set(Object.values(s.accel?.picks || {}).flat());
  const picks = s.players.filter((p) => chosen.has(p.id) && canReturn(p));
  if (!picks.length) fail('No team has picked anyone yet');
  // Reserves come up after everyone who was already in the auction.
  const late = new Set(picks.filter((p) => p.status === 'withdrawn').map((p) => p.id));
  const round = (s.accel?.round || 0) + 1;
  for (const p of picks) {
    p.home ??= { set: p.set, base: p.base }; // where they first came from, for order and price
    Object.assign(p, { status: 'pool', set: 'accel', base: accelPrice(p.home.base, round), returns: (p.returns || 0) + 1, reserve: false });
  }
  if (!s.sets.some((x) => x.id === 'accel')) s.sets.push({ id: 'accel', name: 'Accelerated' });
  s.sets = orderSets(s.sets);
  s.setIndex = s.sets.findIndex((x) => x.id === 'accel');
  // Same order as the main auction: set by set, random within a set.
  const rank = new Map(s.sets.map((x, i) => [x.id, i]));
  const inOrder = (list) => {
    const bySet = Map.groupBy(list, (p) => p.home.set);
    return [...bySet.keys()]
      .sort((x, y) => (rank.get(x) ?? 1e9) - (rank.get(y) ?? 1e9))
      .flatMap((k) => shuffle(bySet.get(k).map((p) => p.id)));
  };
  s.queue = [...inOrder(picks.filter((p) => !late.has(p.id))), ...inOrder(picks.filter((p) => late.has(p.id)))];
  s.accel = { round, picks: {} };
  s.phase = 'live';
  s.paused = false;
  s.nextAt = now + 3000;
  note(s, 'phase', `Accelerated round ${round}: ${picks.length} player(s) return at ${Math.round(accelShare(round) * 100)}% of base`);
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
  openPicks(s);
  note(s, 'phase', 'Auction reopened');
}

// ---------- team votes ----------
// Finishing the auction, or starting the accelerated rounds before every set has come up, needs
// every team that has joined to agree. One "no" cancels the vote. If a team does not answer
// within VOTE_WAIT the host may go ahead without it. Once agreed, it happens as soon as no bid
// is in progress (an unbid player on the block simply goes back to the pool).
export const VOTE_WAIT = 2 * 60000;
const VOTES = {
  finish: { phases: ['live', 'accel_select'], text: 'finish the auction now' },
  accel: { phases: ['live'], text: 'start the accelerated rounds now' },
};

export function proposeVote(s, kind, voters, now = Date.now()) {
  const v = VOTES[kind] || fail('Unknown vote');
  requirePhase(s, ...v.phases);
  if (s.vote) fail('A vote is already running');
  const teams = s.teams.filter((t) => voters.includes(t.id)).map((t) => t.id);
  if (!teams.length) fail('No team has joined yet');
  s.vote = { kind, at: now, voters: teams, votes: {}, passed: false };
  note(s, 'vote', `The host asks every team: ${v.text}?`);
}

export function castVote(s, teamId, agree) {
  const v = s.vote || fail('There is no vote right now');
  if (!v.voters.includes(teamId)) fail('Your team is not part of this vote');
  if (v.passed) fail('This vote is already decided');
  if (!agree) {
    note(s, 'vote', `${team(s, teamId).short} said no, so the auction carries on`);
    s.vote = null;
    return;
  }
  v.votes[teamId] = true;
  if (v.voters.every((id) => v.votes[id])) agreed(s);
}

// The host may go ahead once every team has had VOTE_WAIT to answer and nobody said no.
export function forceVote(s, now = Date.now()) {
  const v = s.vote || fail('There is no vote right now');
  if (now - v.at < VOTE_WAIT) fail(`Wait ${Math.ceil((VOTE_WAIT - (now - v.at)) / 1000)} s more for every team to answer`);
  agreed(s, true);
}

export function cancelVote(s) {
  if (!s.vote) fail('There is no vote right now');
  note(s, 'vote', 'The host withdrew the vote');
  s.vote = null;
}

function agreed(s, forced = false) {
  s.vote.passed = true;
  note(s, 'vote', forced ? 'The host went ahead after waiting for every team' : 'Every team agreed');
  settleVote(s);
}

// Carries out an agreed vote once no bid is in progress. Returns true when it did.
export function settleVote(s) {
  const v = s.vote;
  if (!v?.passed) return false;
  const c = s.current;
  if (c && (c.history.length || c.stage !== 'bidding')) return false;
  if (!VOTES[v.kind].phases.includes(s.phase)) {
    s.vote = null; // the auction already moved past it
    return true;
  }
  s.vote = null;
  if (v.kind === 'finish') finish(s);
  else {
    clearUnbid(s);
    s.nextAt = null;
    openPicks(s);
    note(s, 'phase', 'The teams agreed to start the accelerated rounds. Players from the sets still to come are in the pick list.');
    touch(s);
  }
  return true;
}

// Drives all clocks. Returns true when something changed.
export function tick(s, now = Date.now()) {
  if (settleVote(s)) return true;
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
