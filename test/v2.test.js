import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../server/engine.js';
import { quickPick } from '../public/js/pick.js';

const byName = (s, n) => s.players.find((p) => p.name === n);
const block = (s, name, now = 0) => {
  s.current = null;
  s.queue = [byName(s, name).id];
  E.nextPlayer(s, now);
};
// CSK holds the RTM for Shivam Dube (overseas variants use Dewald Brevis); MI and RCB bid.
function rtmSetup(patch = {}) {
  const s = E.createSession({ teams: ['CSK', 'MI', 'RCB'] });
  E.updateSettings(s, patch);
  E.startAuction(s);
  const [csk, mi, rcb] = s.teams;
  return { s, csk, mi, rcb };
}
function win(s, team, name) {
  block(s, name);
  E.placeBid(s, team.id, E.nextBid(s), 0);
  E.hammer(s, 0);
}
const owner = (s, name) => byName(s, name).soldTo;

test('RTM: offered, final bid, then match or let go', () => {
  const { s, csk, mi, rcb } = rtmSetup();
  win(s, mi, 'Shivam Dube');
  assert.equal(s.current.stage, 'rtm_offer');
  assert.throws(() => E.rtmUse(s, rcb.id, 0), /No RTM decision/);
  assert.throws(() => E.placeBid(s, rcb.id, E.nextBid(s), 0), /closed/);
  assert.throws(() => E.undoBid(s, 0), /No bid to undo/);
  E.rtmUse(s, csk.id, 0);
  assert.throws(() => E.finalBid(s, csk.id, 900, 0), /No final bid/);
  assert.throws(() => E.finalBid(s, mi.id, 100, 0), /lower/);
  assert.throws(() => E.finalBid(s, mi.id, 999999, 0), /Keep|purse/i);
  E.finalBid(s, mi.id, 1500, 0);
  assert.equal(s.current.stage, 'rtm_match');
  E.rtmDecline(s, 0);
  assert.equal(owner(s, 'Shivam Dube'), mi.id);
  assert.equal(byName(s, 'Shivam Dube').price, 1500);
  assert.equal(csk.rtmLeft, 6, 'no card is spent when letting go');
});

test('RTM: keeping the price, matching it, and undoing the sale returns the card', () => {
  const { s, csk, mi } = rtmSetup();
  win(s, mi, 'Shivam Dube');
  E.rtmUse(s, csk.id, 0);
  E.finalBid(s, mi.id, s.current.bid, 0);
  E.rtmMatch(s, csk.id, 0);
  assert.equal(owner(s, 'Shivam Dube'), csk.id);
  assert.equal(byName(s, 'Shivam Dube').price, 200);
  assert.equal(csk.rtmLeft, 5);
  E.reauctionPrevious(s, 0);
  assert.equal(csk.rtmLeft, 6);
  assert.equal(owner(s, 'Shivam Dube'), null);
  assert.equal(s.current.playerId, byName(s, 'Shivam Dube').id);
  assert.ok(s.paused);
});

test('RTM: every clock running out resolves the sale', () => {
  const { s, csk, mi } = rtmSetup();
  win(s, mi, 'Shivam Dube');
  E.tick(s, 1e6);
  assert.equal(owner(s, 'Shivam Dube'), mi.id, 'no answer to the offer');

  win(s, mi, 'Ruturaj Gaikwad');
  E.rtmUse(s, csk.id, 0);
  E.tick(s, 1e6);
  assert.equal(s.current.stage, 'rtm_match', 'no final bid keeps the price');
  assert.equal(s.current.bid, 200);
  E.tick(s, 2e6);
  assert.equal(owner(s, 'Ruturaj Gaikwad'), mi.id, 'no answer to the match');
  assert.equal(csk.rtmLeft, 6);
});

test('RTM: not offered when the former team cannot take the player', () => {
  for (const spoil of [
    ({ csk }) => {
      csk.rtmLeft = 0;
    },
    ({ csk }) => {
      csk.purse = 100;
    },
    ({ s }) => {
      s.settings.rtmEnabled = false;
    },
  ]) {
    const game = rtmSetup();
    spoil(game);
    win(game.s, game.mi, 'Shivam Dube');
    assert.equal(game.s.current, null);
    assert.equal(owner(game.s, 'Shivam Dube'), game.mi.id);
  }
  const full = rtmSetup({ squadMin: 0, squadMax: 1, roleMin: { BAT: 0, BOWL: 0, AR: 0, WK: 0 } });
  win(full.s, full.csk, 'Ruturaj Gaikwad');
  win(full.s, full.mi, 'Shivam Dube');
  assert.equal(owner(full.s, 'Shivam Dube'), full.mi.id);
  const os = rtmSetup({ overseasMax: 0 });
  os.mi.purse = 12000;
  os.s.settings.overseasMax = 1;
  win(os.s, os.csk, 'Noor Ahmad');
  win(os.s, os.mi, 'Dewald Brevis');
  assert.equal(owner(os.s, 'Dewald Brevis'), os.mi.id, 'overseas limit blocks the RTM');
  const own = rtmSetup();
  win(own.s, own.csk, 'Shivam Dube');
  assert.equal(owner(own.s, 'Shivam Dube'), own.csk.id, 'no RTM against yourself');
});

test('RTM tag: the holder sees green only when the hammer would really offer RTM', () => {
  const tag = (g, name = 'Shivam Dube') => E.rtmCheck(g.s, g.csk.id, byName(g.s, name), g.s.current?.bid);
  const g = rtmSetup();
  block(g.s, 'Shivam Dube');
  assert.deepEqual(E.rtmCheck(g.s, g.csk.id, byName(g.s, 'Shivam Dube'), byName(g.s, 'Shivam Dube').base), { ok: true });
  assert.equal(E.rtmCheck(g.s, g.mi.id, byName(g.s, 'Shivam Dube'), 200), null, 'only the former team has a tag');
  E.placeBid(g.s, g.csk.id, E.nextBid(g.s), 0);
  assert.deepEqual(tag(g), { ok: false, why: 'You lead' });
  E.placeBid(g.s, g.mi.id, E.nextBid(g.s), 0);
  assert.deepEqual(tag(g), { ok: true }, 'green again once outbid');
  const off = rtmSetup({ rtmEnabled: false });
  block(off.s, 'Shivam Dube');
  assert.equal(tag(off), null, 'no tag when the room has RTM off');

  // Whatever spoils the RTM, the tag before the hammer says what the hammer then does.
  for (const [spoil, why] of [
    [() => {}, null],
    [({ csk }) => (csk.rtmLeft = 0), /No RTM cards/],
    [({ csk }) => (csk.purse = 100), /purse|keep/i],
  ]) {
    const game = rtmSetup();
    spoil(game);
    block(game.s, 'Shivam Dube');
    E.placeBid(game.s, game.mi.id, E.nextBid(game.s), 0);
    const before = tag(game);
    if (why) assert.match(before.why, why);
    E.hammer(game.s, 0);
    assert.equal(before.ok, game.s.current?.stage === 'rtm_offer');
  }
});

test('RTM: a final bid the former team cannot match ends the sale at once', () => {
  const { s, csk, mi } = rtmSetup({ squadMin: 0, roleMin: { BAT: 0, BOWL: 0, AR: 0, WK: 0 } });
  csk.purse = 500;
  win(s, mi, 'Shivam Dube');
  E.rtmUse(s, csk.id, 0);
  E.finalBid(s, mi.id, 600, 0);
  assert.equal(s.current, null);
  assert.equal(owner(s, 'Shivam Dube'), mi.id);
  assert.equal(byName(s, 'Shivam Dube').price, 600);
  assert.equal(csk.rtmLeft, 6);
});

test('RTM: pause blocks decisions, restart keeps the stage, host can close it', () => {
  const { s, csk, mi } = rtmSetup();
  win(s, mi, 'Shivam Dube');
  E.pause(s, 0);
  assert.throws(() => E.rtmUse(s, csk.id, 0), /paused/);
  E.resume(s, 0);
  E.rtmUse(s, csk.id, 0);
  E.pause(s, 0);
  assert.throws(() => E.finalBid(s, mi.id, 900, 0), /paused/);
  E.recover(s);
  assert.equal(s.current.stage, 'rtm_raise');
  assert.equal(s.current.remaining, s.settings.rtmSeconds * 1000);
  E.resume(s, 0);
  E.finalBid(s, mi.id, 900, 0);
  E.hammer(s, 0);
  assert.equal(owner(s, 'Shivam Dube'), mi.id);
});

test('RTM cards reach a team that never touched the retention screen', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.openRetention(s);
  E.startAuction(s);
  assert.deepEqual(
    s.teams.map((t) => t.rtmLeft),
    [6, 6],
  );
});

test('re-auction: restart the current player, or bring back the previous one', () => {
  const { s, mi, rcb } = rtmSetup();
  block(s, 'Sunil Narine');
  const kohli = byName(s, 'Sunil Narine');
  E.placeBid(s, mi.id, E.nextBid(s), 0);
  E.placeBid(s, rcb.id, E.nextBid(s), 0);
  E.reauctionCurrent(s, 0);
  assert.equal(s.current.playerId, kohli.id);
  assert.deepEqual([s.current.bid, s.current.bidder, s.current.history.length], [0, null, 0], 'starts again from base');
  assert.ok(s.paused, 'waits for the host to resume');
  E.resume(s, 0);

  // Sold, then the next player draws bids: bring the sold one back.
  E.placeBid(s, mi.id, E.nextBid(s), 0);
  E.hammer(s, 0);
  assert.equal(kohli.soldTo, mi.id);
  E.nextPlayer(s, 0);
  const next = s.current.playerId;
  E.placeBid(s, rcb.id, E.nextBid(s), 0);
  E.reauctionPrevious(s, 0);
  assert.equal(s.current.playerId, kohli.id);
  assert.equal(kohli.status, 'pool');
  assert.equal(E.remaining(s, mi.id), 12000, 'the money goes back');
  assert.equal(s.queue[0], next, 'the interrupted player comes up next');
  assert.ok(s.paused);
  assert.throws(() => E.reauctionPrevious(s, 0), /No previous player/, 'only one step back');

  // Skipped and unsold players come back the same way.
  E.resume(s, 0);
  E.skip(s, 0);
  E.nextPlayer(s, 0);
  assert.equal(s.current.playerId, next);
  E.reauctionPrevious(s, 0);
  assert.equal(s.current.playerId, kohli.id);
  assert.equal(s.queue[0], next);
});

test('re-auction after the last set, and old saves keep their last result', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.selectPool(s, [byName(s, 'Virat Kohli').id]);
  E.startAuction(s);
  E.nextPlayer(s, 0);
  E.hammer(s, 0);
  E.nextPlayer(s, 0);
  assert.equal(s.phase, 'accel_select');
  E.reauctionPrevious(s, 0);
  assert.equal(s.phase, 'live');
  assert.equal(s.current.playerId, byName(s, 'Virat Kohli').id);

  const old = { phase: 'live', sets: [], undo: { playerId: 'p9', type: 'sale' } };
  E.upgrade(old);
  assert.equal(old.previous, 'p9');
  assert.equal(old.undo, undefined);
});

test('sets always run in the fixed order, and every player comes up exactly once', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  const ids = s.sets.map((x) => x.id);
  assert.deepEqual(ids.slice(0, 10), ['marquee', 'marquee2', 'bat1', 'bowl1', 'ar1', 'wk1', 'bat2', 'bowl2', 'ar2', 'wk2']);
  E.startAuction(s);
  const seen = [];
  while (s.phase === 'live') {
    E.nextPlayer(s, 0);
    if (s.current) {
      seen.push(s.current.playerId);
      E.hammer(s, 0);
    }
  }
  const ran = s.log.filter((l) => l.type === 'set').map((l) => l.text.replace('Set: ', ''));
  assert.deepEqual(
    ran,
    s.sets.map((x) => x.name),
    'each set once, in order',
  );
  assert.equal(new Set(seen).size, seen.length, 'nobody comes up twice');
  assert.equal(seen.length, s.players.length, 'and nobody is lost');
});

test('a saved auction that has not started gets the fixed order; a started one is left alone', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  const shuffled = [...s.sets].reverse();
  s.sets = [...shuffled];
  E.upgrade(s);
  assert.equal(s.sets[0].id, 'marquee');
  s.sets = [...shuffled];
  s.phase = 'live';
  E.upgrade(s);
  assert.deepEqual(s.sets, shuffled);
});

test('choosing 100 players: only they are auctioned; retention still sees the full squad', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  const ids = quickPick(s.players, 100);
  assert.equal(new Set(ids).size, 100);
  const chosen = s.players.filter((p) => ids.includes(p.id));
  for (const role of E.ROLES) assert.ok(chosen.filter((p) => p.role === role).length >= 10, role);
  assert.equal(
    chosen.filter((p) => p.set === 'marquee').length,
    s.players.filter((p) => p.set === 'marquee').length,
    'every marquee player is picked',
  );
  E.selectPool(s, ids);
  assert.equal(s.players.filter((p) => p.status === 'pool').length, 100);

  const csk = s.teams[0];
  const outsider = s.players.find((p) => p.team === 'CSK' && !ids.includes(p.id));
  E.openRetention(s);
  E.setRetentions(s, csk.id, [outsider.id]);
  E.setRetentions(s, csk.id, []);
  assert.equal(outsider.status, 'withdrawn', 'releasing does not add them to the auction');
  E.startAuction(s);
  const seen = new Set();
  while (s.phase === 'live') {
    E.nextPlayer(s, 0);
    if (s.current) {
      seen.add(s.current.playerId);
      E.hammer(s, 0);
    }
  }
  assert.equal(seen.size, 100);
});

test('finishing with an unbid player on the block returns them to the pool', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.startAuction(s);
  const [csk] = s.teams;
  block(s, 'Virat Kohli');
  E.placeBid(s, csk.id, E.nextBid(s), 0);
  assert.throws(() => E.finish(s), /Sell or skip/);
  assert.equal(s.current.playerId, byName(s, 'Virat Kohli').id, 'a live bid is never dropped');
  E.undoBid(s, 0);
  E.finish(s);
  assert.equal(s.phase, 'finished');
  assert.equal(s.current, null);
  assert.equal(byName(s, 'Virat Kohli').status, 'pool');
});

test('default pool: IPL 2027 players only, in sets of at most 18, best sets first', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  const names = s.players.map((p) => p.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, 'no duplicate players');
  for (const gone of ['MS Dhoni', 'Ajinkya Rahane', 'Glenn Maxwell', 'Travis Head']) assert.equal(byName(s, gone), undefined);
  for (const x of s.sets) {
    const list = s.players.filter((p) => p.set === x.id);
    assert.ok(list.length > 0 && list.length <= 18, `${x.name} has ${list.length}`);
    const role = { bat: 'BAT', ar: 'AR', wk: 'WK', bowl: 'BOWL' }[x.id.replace(/\d/, '')];
    if (role)
      assert.ok(
        list.every((p) => p.role === role),
        x.name,
      );
  }
  assert.deepEqual(
    s.sets.slice(0, 3).map((x) => x.name),
    ['Marquee 1', 'Marquee 2', 'Batters 1'],
  );
  assert.equal(byName(s, 'Virat Kohli').set, 'marquee');
  for (const [set, roles] of [
    ['marquee', ['BAT', 'AR']],
    ['marquee2', ['WK', 'BOWL']],
  ])
    for (const p of s.players.filter((x) => x.set === set)) assert.ok(p.capped && roles.includes(p.role), `${p.name} in ${set}`);
  assert.equal(byName(s, 'Cameron Green').role, 'AR');
  assert.equal(byName(s, 'Phil Salt').role, 'WK');
  assert.equal(byName(s, 'Rishabh Pant').team, 'DC', '2027 teams');
});

test('players and sets are locked once the auction starts', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  const salt = byName(s, 'Phil Salt');
  E.bulkPlayers(s, { ids: [salt.id], set: 'marquee' });
  assert.equal(salt.set, 'marquee', 'free to change before the start');
  E.startAuction(s);
  E.nextPlayer(s, 0);
  const locked = /locked once the auction starts/;
  assert.throws(() => E.bulkPlayers(s, { ids: [salt.id], set: 'bat3' }), locked);
  assert.throws(() => E.savePlayer(s, { id: salt.id, base: 500 }), locked);
  assert.throws(() => E.savePlayer(s, { name: 'New Guy' }), locked);
  assert.throws(() => E.deletePlayer(s, salt.id), locked);
  assert.equal(salt.set, 'marquee');
});

test('accelerated rounds: every team picks, the round takes them all, prices fall by round', () => {
  const s = E.createSession({ teams: ['CSK', 'MI', 'RCB'] });
  const names = ['Virat Kohli', 'Jasprit Bumrah', 'Noor Ahmad', 'Phil Salt'];
  E.selectPool(
    s,
    names.map((n) => byName(s, n).id),
  );
  E.startAuction(s);
  const unsoldAll = () => {
    while (s.phase === 'live') {
      E.nextPlayer(s, 0);
      if (s.current) E.hammer(s, 0);
    }
  };
  unsoldAll();
  assert.equal(s.phase, 'accel_select');
  const [csk, mi, rcb] = s.teams;
  const id = (n) => byName(s, n).id;
  assert.throws(() => E.startAccelerated(s, 0), /No team has picked/);
  E.pickAccelerated(s, csk.id, [id('Virat Kohli'), id('Noor Ahmad')]);
  E.pickAccelerated(s, mi.id, [id('Noor Ahmad'), id('Phil Salt')]);
  E.pickAccelerated(s, rcb.id, []);
  assert.throws(() => E.pickAccelerated(s, rcb.id, ['nobody']), /Unknown player|not found|No player/i);
  const kohliBase = byName(s, 'Virat Kohli').base;
  E.startAccelerated(s, 0);
  assert.equal(s.queue.length, 3, 'the union of all picks, once each');
  assert.ok(!s.queue.includes(id('Jasprit Bumrah')), 'nobody picked him');
  assert.equal(byName(s, 'Virat Kohli').base, kohliBase, 'round 1 is at full base');
  const order = s.queue.map((x) => s.players.find((p) => p.id === x).home.set);
  const rank = (set) => s.sets.findIndex((x) => x.id === set);
  assert.deepEqual(
    order.map(rank),
    [...order.map(rank)].sort((x, y) => x - y),
    'set order, stars first',
  );

  // Round 2 at 75%, round 3 and later at 50%, with no limit on rounds or returns.
  for (const [round, share] of [
    [2, 0.75],
    [3, 0.5],
    [4, 0.5],
  ]) {
    unsoldAll();
    E.pickAccelerated(s, rcb.id, [id('Virat Kohli')]);
    E.startAccelerated(s, 0);
    assert.equal(s.accel.round, round);
    assert.equal(byName(s, 'Virat Kohli').base, E.accelPrice(kohliBase, round));
    assert.ok(Math.abs(byName(s, 'Virat Kohli').base - kohliBase * share) <= 10);
  }
});

test('accelerated prices: rounded to 5 lakh under 1 crore, 10 lakh above, never under 20 lakh', () => {
  assert.equal(E.accelPrice(200, 1), 200);
  assert.equal(E.accelPrice(200, 2), 150);
  assert.equal(E.accelPrice(125, 2), 95, '93.75 lakh rounds to the nearest 5 lakh');
  assert.equal(E.accelPrice(150, 3), 75);
  assert.equal(E.accelPrice(30, 3), 20, 'never under 20 lakh');
  assert.equal(E.accelPrice(20, 3), 20);
  assert.equal(E.accelPrice(1250, 2), 940, '937.5 rounds to 940');
  assert.equal(E.accelPrice(1250, 3), 630, '625 rounds to 630');
});

test('votes: one "no" cancels; when all agree it waits for the bid, then opens accelerated picks', () => {
  const s = E.createSession({ teams: ['CSK', 'MI', 'RCB'] });
  E.startAuction(s);
  E.nextPlayer(s, 0);
  const [csk, mi, rcb] = s.teams;
  assert.throws(() => E.proposeVote(s, 'accel', [], 0), /No team has joined/);
  E.proposeVote(s, 'accel', [csk.id, mi.id], 0); // RCB never joined, so it does not vote
  assert.throws(() => E.proposeVote(s, 'finish', [csk.id], 0), /already running/);
  assert.throws(() => E.castVote(s, rcb.id, true), /not part of this vote/);
  E.castVote(s, csk.id, true);
  E.castVote(s, mi.id, false);
  assert.equal(s.vote, null, 'one no cancels it');
  assert.equal(s.phase, 'live');

  E.proposeVote(s, 'accel', [csk.id, mi.id], 0);
  E.placeBid(s, mi.id, E.nextBid(s), 0);
  E.castVote(s, csk.id, true);
  E.castVote(s, mi.id, true);
  assert.equal(s.phase, 'live', 'a bid in progress is never cut short');
  while (s.current) E.hammer(s, 0); // a random player may go through Right to Match first
  assert.equal(E.tick(s, 1), true);
  assert.equal(s.phase, 'accel_select');
  const later = s.players.find((p) => p.set === 'bowl3');
  assert.ok(E.canReturn(later), 'players from sets that never came up can be picked');
  E.pickAccelerated(s, csk.id, [later.id]);
  E.startAccelerated(s, 0);
  E.nextPlayer(s, 0);
  assert.equal(s.current.playerId, later.id);
  E.hammer(s, 0);
  E.nextPlayer(s, 0);
  assert.equal(s.phase, 'accel_select', 'the old sets do not restart after the round');
  assert.ok(
    s.players.some((p) => p.status === 'pool' && p.set === 'bowl3'),
    'the rest stay in the pick list',
  );
});

test('votes: the host may go ahead after 2 minutes; finishing works from any stage', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.startAuction(s);
  E.nextPlayer(s, 0);
  const [csk, mi] = s.teams;
  E.proposeVote(s, 'finish', [csk.id, mi.id], 0);
  E.castVote(s, csk.id, true);
  assert.throws(() => E.forceVote(s, 60000), /Wait 60 s more/);
  E.forceVote(s, E.VOTE_WAIT);
  assert.equal(s.phase, 'finished', 'an unbid player on the block simply goes back');
  assert.equal(s.current, null);
  E.reopen(s);
  E.proposeVote(s, 'finish', [csk.id], 0);
  E.cancelVote(s);
  assert.equal(s.vote, null);
  assert.throws(() => E.proposeVote(s, 'accel', [csk.id], 0), /Not allowed/, 'already in the accelerated stage');
});
