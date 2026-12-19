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
  E.undoLast(s, 0);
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

test('skip and undo, with and without the next player already on the block', () => {
  const { s, mi, rcb } = rtmSetup();
  block(s, 'Virat Kohli');
  const kohli = byName(s, 'Virat Kohli');
  E.placeBid(s, mi.id, 200, 0);
  E.skip(s, 0);
  assert.equal(kohli.status, 'skipped');
  assert.equal(E.remaining(s, mi.id), 12000, 'dropped bids cost nothing');
  E.undoLast(s, 0);
  assert.equal(s.current.playerId, kohli.id);
  assert.equal(s.current.bidder, null);

  E.skip(s, 0);
  E.nextPlayer(s, 0);
  const next = s.current.playerId;
  E.undoLast(s, 0);
  assert.equal(s.current.playerId, kohli.id, 'skipped player comes straight back');
  assert.equal(s.queue[0], next, 'the other one waits');

  E.skip(s, 0);
  E.nextPlayer(s, 0);
  E.placeBid(s, rcb.id, E.nextBid(s), 0);
  const running = s.current.playerId;
  E.bringBack(s, kohli.id, 0);
  assert.equal(s.current.playerId, running, 'a live bid is not interrupted');
  assert.equal(s.queue[0], kohli.id);
  assert.equal(kohli.status, 'pool');
});

test('jumping to a later set does not lose the earlier ones', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.selectPool(
    s,
    ['Virat Kohli', 'Noor Ahmad'].map((n) => byName(s, n).id),
  );
  E.startAuction(s);
  E.chooseSet(s, byName(s, 'Noor Ahmad').set);
  E.nextPlayer(s, 0);
  E.skip(s, 0);
  E.nextPlayer(s, 0);
  assert.equal(s.current.playerId, byName(s, 'Virat Kohli').id);
  E.skip(s, 0);
  E.nextPlayer(s, 0);
  assert.equal(s.phase, 'accel_select');
  E.bringBack(s, byName(s, 'Noor Ahmad').id, 0);
  assert.equal(s.phase, 'live');
  assert.equal(s.current.playerId, byName(s, 'Noor Ahmad').id);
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

test('jumping to a set or finishing with an unbid player on the block returns them to the pool', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.startAuction(s);
  const [csk] = s.teams;
  block(s, 'Virat Kohli');
  const henry = byName(s, 'Noor Ahmad');
  E.pause(s, 0);
  E.chooseSet(s, henry.set, 0);
  assert.equal(byName(s, 'Virat Kohli').status, 'pool');
  assert.equal(s.players.find((p) => p.id === s.current.playerId).set, henry.set);
  assert.equal(s.paused, true, 'a paused auction stays paused');
  assert.ok(!s.queue.includes(s.current.playerId));
  E.resume(s, 0);
  const onBlock = s.current.playerId;
  E.placeBid(s, csk.id, E.nextBid(s), 0);
  assert.throws(() => E.chooseSet(s, byName(s, 'Virat Kohli').set, 0), /Sell or skip/);
  assert.throws(() => E.finish(s), /Sell or skip/);
  assert.equal(s.current.playerId, onBlock, 'a live bid is never dropped');
  E.undoBid(s, 0);
  E.finish(s);
  assert.equal(s.phase, 'finished');
  assert.equal(s.current, null);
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

test('moving a player to another set keeps the running queue right', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.startAuction(s);
  E.nextPlayer(s, 0);
  const move = (p, set) => E.bulkPlayers(s, { ids: [p.id], set });
  const waiting = s.players.find((p) => p.id === s.queue[0]);
  move(waiting, 'bat3');
  assert.ok(!s.queue.includes(waiting.id), 'leaves the set being auctioned');
  const salt = byName(s, 'Phil Salt');
  move(salt, 'marquee');
  assert.equal(s.queue.filter((id) => id === salt.id).length, 1, 'joins the set being auctioned, once');
  const onBlock = s.players.find((p) => p.id === s.current.playerId);
  move(onBlock, 'bat2');
  assert.equal(s.current.playerId, onBlock.id);
  assert.ok(!s.queue.includes(onBlock.id));
  assert.throws(() => move(salt, 'nope'), /Unknown set/);
  const seen = [];
  while (s.phase === 'live') {
    if (s.current) {
      seen.push(s.current.playerId);
      E.hammer(s, 0);
    }
    E.nextPlayer(s, 0);
  }
  assert.equal(new Set(seen).size, seen.length, 'nobody comes up twice');
  assert.equal(seen.length, 282, 'and nobody is lost');
});
