import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../server/engine.js';
import * as T from '../server/trades.js';

const byName = (s, name) => s.players.find((p) => p.name === name);
const give = (s, team, name, price) => Object.assign(byName(s, name), { status: 'sold', soldTo: team.id, price, via: 'auction' });

// A running auction with nobody on the block. Small squad rules, so each test sets only what it is about.
function running(settings = {}) {
  const s = E.createSession({ teams: ['CSK', 'MI', 'RCB'] });
  E.startAuction(s);
  Object.assign(s.settings, { squadMin: 0, roleMin: { BAT: 0, BOWL: 0, AR: 0, WK: 0 } }, settings);
  const [csk, mi, rcb] = s.teams;
  give(s, csk, 'Virat Kohli', 1000);
  give(s, csk, 'Axar Patel', 500);
  give(s, mi, 'Jasprit Bumrah', 400);
  give(s, mi, 'Rashid Khan', 700);
  T.settleTrades(s);
  return { s, csk, mi, rcb, id: (name) => byName(s, name).id, left: (t) => E.remaining(s, t.id) };
}
const agree = (s, from, deal) => {
  const t = T.offerTrade(s, from.id, deal);
  T.answerTrade(s, deal.to, { id: t.id, accept: true });
  T.approveTrade(s, { id: t.id, approve: true });
  T.settleTrades(s);
  return s.trades.find((x) => x.id === t.id);
};

test('trade: a straight swap leaves both purses as they were', () => {
  const { s, csk, mi, id, left } = running();
  const before = [left(csk), left(mi)];
  const t = agree(s, csk, { to: mi.id, give: [id('Virat Kohli')], get: [id('Jasprit Bumrah')] });
  assert.equal(t.status, 'done');
  assert.equal(byName(s, 'Virat Kohli').soldTo, mi.id);
  assert.equal(byName(s, 'Jasprit Bumrah').soldTo, csk.id);
  assert.deepEqual([left(csk), left(mi)], before);
  assert.equal(byName(s, 'Virat Kohli').price, 1000, 'the price they were bought for stays');
});

test('trade: only the cash moves, whoever pays, and undo puts everything back', () => {
  const { s, csk, mi, rcb, id, left } = running();
  const before = [left(csk), left(mi), left(rcb)];
  const sale = agree(s, csk, { to: mi.id, give: [id('Virat Kohli')], cash: -1200 });
  assert.equal(left(csk), before[0] + 1200);
  assert.equal(left(mi), before[1] - 1200);
  const mix = agree(s, rcb, { to: mi.id, get: [id('Virat Kohli'), id('Rashid Khan')], cash: 300 });
  assert.equal(left(mi), before[1] - 900);
  assert.equal(left(rcb), before[2] - 300);

  assert.throws(() => T.undoTrade(s, { id: sale.id }), /traded again/);
  T.undoTrade(s, { id: mix.id });
  T.undoTrade(s, { id: sale.id });
  assert.deepEqual([left(csk), left(mi), left(rcb)], before);
  assert.equal(byName(s, 'Virat Kohli').soldTo, csk.id);
  assert.equal(byName(s, 'Virat Kohli').trade, null);
  assert.equal(T.tradesUsed(s, mi.id), 0, 'an undone trade does not count');
});

test('trade: an approved trade waits until nobody is on the block', () => {
  const { s, csk, mi, id } = running();
  E.nextPlayer(s, 0);
  const t = agree(s, csk, { to: mi.id, give: [id('Axar Patel')], cash: -100 });
  assert.equal(t.status, 'approved');
  assert.equal(byName(s, 'Axar Patel').soldTo, csk.id);
  E.hammer(s, 0);
  T.settleTrades(s);
  assert.equal(t.status, 'done');
  assert.equal(byName(s, 'Axar Patel').soldTo, mi.id);
});

test('trade: money spent while it waits cancels it instead of breaking a purse', () => {
  const { s, csk, mi, id, left } = running();
  E.nextPlayer(s, 0);
  const t = agree(s, csk, { to: mi.id, give: [id('Axar Patel')], cash: -left(mi) });
  give(s, mi, 'Phil Salt', 200);
  E.hammer(s, 0);
  T.settleTrades(s);
  assert.equal(t.status, 'cancelled');
  assert.match(t.reason, /purse/);
  assert.equal(byName(s, 'Axar Patel').soldTo, csk.id);
});

test('trade: each step belongs to the right team, and the host has the last word', () => {
  const { s, csk, mi, rcb, id } = running();
  const deal = { to: mi.id, give: [id('Axar Patel')], get: [id('Jasprit Bumrah')] };
  const t = T.offerTrade(s, csk.id, deal);
  assert.throws(() => T.approveTrade(s, { id: t.id, approve: true }), /not waiting/, 'the other team answers first');
  assert.throws(() => T.answerTrade(s, csk.id, { id: t.id, accept: true }), /not for you/);
  assert.throws(() => T.answerTrade(s, rcb.id, { id: t.id, accept: true }), /not for you/);
  assert.throws(() => T.withdrawTrade(s, rcb.id, { id: t.id }), /not your offer/);
  T.answerTrade(s, mi.id, { id: t.id, accept: true });
  T.settleTrades(s);
  assert.equal(byName(s, 'Axar Patel').soldTo, csk.id, 'nothing moves before the host approves');
  T.withdrawTrade(s, mi.id, { id: t.id });
  assert.throws(() => T.approveTrade(s, { id: t.id, approve: true }), /not waiting/);

  // Others never see an open offer.
  const second = T.offerTrade(s, csk.id, deal);
  assert.equal(T.visibleTrades(s, { teamId: rcb.id }).length, 0);
  assert.ok(T.visibleTrades(s, { teamId: mi.id }).some((x) => x.id === second.id));
});

test('trade: bad offers are refused', () => {
  const { s, csk, mi, rcb, id, left } = running();
  const offer = (d) => () => T.offerTrade(s, csk.id, { to: mi.id, ...d });
  assert.throws(offer({ give: [id('Jasprit Bumrah')], cash: -10 }), /has moved/, 'not my player');
  assert.throws(offer({ give: [id('Axar Patel')] }), /Both teams/);
  assert.throws(offer({ give: [id('Axar Patel')], cash: 100 }), /Both teams/, 'a player and cash for nothing');
  assert.throws(offer({ cash: 100 }), /at least one player/);
  assert.throws(offer({ give: [id('Axar Patel'), id('Axar Patel')], cash: -10 }), /twice/);
  assert.throws(offer({ get: [id('Jasprit Bumrah')], cash: 10.5 }), /whole number/);
  assert.throws(offer({ get: [id('Jasprit Bumrah')], cash: left(csk) + 1 }), /enough purse/);
  assert.throws(offer({ to: csk.id, give: [id('Axar Patel')], cash: -10 }), /another team/);
  assert.throws(() => T.offerTrade(s, rcb.id, { to: mi.id, get: 'x', cash: 1 }), /At most/);
});

test('trade: squad rules hold for both teams', () => {
  const a = running({ overseasMax: 1 });
  give(a.s, a.csk, 'Phil Salt', 100);
  assert.throws(
    () => T.offerTrade(a.s, a.csk.id, { to: a.mi.id, give: [a.id('Axar Patel')], get: [a.id('Rashid Khan')] }),
    /CSK would have more than 1 overseas/,
  );
  const b = running({ squadMax: 2 });
  assert.throws(() => T.offerTrade(b.s, b.csk.id, { to: b.mi.id, give: [b.id('Axar Patel')], cash: -10 }), /MI would have more than 2/);
  const c = running({ squadMin: 10 });
  assert.throws(
    () => T.offerTrade(c.s, c.csk.id, { to: c.mi.id, get: [c.id('Rashid Khan')], cash: c.left(c.csk) }),
    /CSK must keep/,
    'money for the rest of the squad is protected',
  );
});

test('trade: three per team, then no more', () => {
  const { s, csk, mi, rcb, id } = running();
  const k = id('Axar Patel');
  agree(s, csk, { to: mi.id, give: [k], cash: -10 });
  agree(s, mi, { to: csk.id, give: [k], cash: -10 });
  agree(s, csk, { to: mi.id, give: [k], cash: -10 });
  assert.throws(() => T.offerTrade(s, mi.id, { to: rcb.id, give: [k], cash: -10 }), /MI have used all 3/);
});

test('trade: listings and offers disappear when they stop making sense', () => {
  const { s, csk, mi, id } = running();
  assert.throws(() => T.listPlayer(s, csk.id, { playerId: id('Rashid Khan'), want: 'cash' }), /your own/);
  T.listPlayer(s, csk.id, { playerId: id('Axar Patel'), want: 'swap' });
  const other = T.offerTrade(s, mi.id, { to: csk.id, get: [id('Axar Patel')], cash: 50 });
  const sale = agree(s, csk, { to: mi.id, give: [id('Axar Patel')], cash: -10 });
  assert.deepEqual(s.listings, {});
  assert.equal(other.status, 'cancelled');

  // A traded player cannot be re-auctioned by accident: the refund would go to the wrong team.
  s.previous = id('Axar Patel');
  assert.throws(() => E.reauctionPrevious(s, 0), /Undo the trade first/);
  T.undoTrade(s, { id: sale.id });
  E.reauctionPrevious(s, 0);
  assert.equal(s.current.playerId, id('Axar Patel'));

  const open = T.offerTrade(s, csk.id, { to: mi.id, give: [id('Virat Kohli')], cash: -10 });
  E.updateSettings(s, { tradesEnabled: false });
  T.settleTrades(s);
  assert.equal(open.status, 'cancelled');
  assert.throws(() => T.offerTrade(s, csk.id, { to: mi.id, give: [id('Virat Kohli')], cash: -10 }), /turned off/);
});

test('trade: auctions from before trading keep working, with trading off', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  delete s.settings.tradesEnabled;
  delete s.settings.tradesMax;
  E.startAuction(s);
  E.nextPlayer(s, 0);
  T.settleTrades(s);
  assert.deepEqual(T.visibleTrades(s, { host: true }), []);
  assert.throws(() => T.offerTrade(s, s.teams[0].id, { to: s.teams[1].id }), /turned off/);
});

test('rules: a new auction asks for two wicketkeepers', () => {
  assert.equal(E.createSession({}).settings.roleMin.WK, 2);
});

test('trade: any run of trades and undos keeps the total money and every purse right', () => {
  const { s, left } = running({ tradesMax: 20, squadMax: 40, overseasMax: 40 });
  let seed = 7;
  const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  s.players
    .filter((p) => p.status === 'pool')
    .forEach((p, i) => i < 24 && Object.assign(p, { status: 'sold', soldTo: s.teams[i % 3].id, price: 50 + rnd(500) }));
  const total = () => s.teams.reduce((n, t) => n + left(t), 0);
  const start = total();
  let done = 0;
  for (let i = 0; i < 200; i++) {
    const [a, b] = [s.teams[rnd(3)], s.teams[rnd(3)]];
    if (a === b) continue;
    const was = [left(a), left(b)];
    const some = (t) =>
      E.squadOf(s, t.id)
        .slice(0, rnd(3))
        .map((p) => p.id);
    const cash = rnd(1001) - 500;
    try {
      const t = agree(s, a, { to: b.id, give: some(a), get: some(b), cash });
      assert.equal(t.status, 'done');
      assert.deepEqual([left(a), left(b)], [was[0] - cash, was[1] + cash]);
      done++;
      if (rnd(3) === 0) {
        T.undoTrade(s, { id: t.id });
        assert.deepEqual([left(a), left(b)], was);
      }
    } catch (e) {
      if (!(e instanceof E.RuleError)) throw e;
    }
    assert.equal(total(), start);
    assert.ok(s.teams.every((t) => left(t) >= 0));
  }
  assert.ok(done > 10, `${done} trades happened`);
});
