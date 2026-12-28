import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';
import * as E from '../server/engine.js';
import { exportSession, importSession } from '../server/excel.js';
import { startServer } from '../server/index.js';

const setup = (patch = {}) => {
  const s = E.createSession({ name: 'T', teams: ['CSK', 'MI'] });
  E.updateSettings(s, patch);
  return s;
};
const byName = (s, n) => s.players.find((p) => p.name === n);
const block = (s, name) => {
  s.queue = [byName(s, name).id];
  s.current = null;
  E.nextPlayer(s, 0);
};

test('seed data is consistent', () => {
  const s = setup();
  assert.ok(s.players.length > 270);
  assert.equal(new Set(s.players.map((p) => p.name)).size, s.players.length);
  assert.ok(s.players.every((p) => p.name && ['BAT', 'BOWL', 'AR', 'WK'].includes(p.role) && p.base > 0));
  assert.ok(byName(s, 'Heinrich Klaasen').overseas && !byName(s, 'Ayush Mhatre').capped);
});

test('new auctions use the short default timers: 12 s first bid, 10 s per bid, 10 s RTM, 4 s break', () => {
  const s = E.createSession({ name: 'T', teams: ['CSK', 'MI'] });
  const { firstBidSeconds, bidSeconds, rtmSeconds, nextDelay } = s.settings;
  assert.deepEqual(
    { firstBidSeconds, bidSeconds, rtmSeconds, nextDelay },
    { firstBidSeconds: 12, bidSeconds: 10, rtmSeconds: 10, nextDelay: 4 },
  );
});

test('bidding: base first, then steps; stale taps and self-outbids are rejected', () => {
  const s = setup();
  const [a, b] = s.teams;
  E.startAuction(s);
  block(s, 'Virat Kohli');
  E.placeBid(s, a.id, 200, 0);
  assert.throws(() => E.placeBid(s, a.id, 220, 0), /already hold/);
  assert.throws(() => E.placeBid(s, b.id, 200, 0), /price moved/);
  E.placeBid(s, b.id, 220, 0);
  E.undoBid(s, 0);
  assert.equal(s.current.bidder, a.id);
  assert.equal(E.tick(s, 1), false);
  assert.equal(E.tick(s, 60000), true);
  assert.equal(byName(s, 'Virat Kohli').soldTo, a.id);
  assert.equal(E.remaining(s, a.id), 12000 - 200);
  E.reauctionPrevious(s, 0);
  assert.equal(E.remaining(s, a.id), 12000);
});

test('limits: purse reserve, overseas and role room', () => {
  const s = setup({ purse: 1000, squadMin: 3, squadMax: 5, overseasMax: 0, roleMin: { BAT: 0, BOWL: 0, AR: 0, WK: 0 } });
  const [a] = s.teams;
  assert.match(E.blockReason(s, a.id, byName(s, 'Rashid Khan'), 200), /Overseas/);
  assert.match(E.blockReason(s, a.id, byName(s, 'Virat Kohli'), 1000), /Must keep/);
  assert.equal(E.blockReason(s, a.id, byName(s, 'Virat Kohli'), 940), null);
  E.updateSettings(s, { squadMin: 0, squadMax: 1, roleMin: { BOWL: 1 } });
  assert.match(E.blockReason(s, a.id, byName(s, 'Virat Kohli'), 100), /other roles/);
});

test('the host cannot sell early: once a bid is in, only the clock sells', () => {
  // RTM off, so the clock sells outright whoever comes up in the random draw.
  const s = setup({ retentionEnabled: false, rtmEnabled: false });
  E.startAuction(s);
  E.nextPlayer(s);
  const [a] = s.teams;
  E.placeBid(s, a.id, E.nextBid(s));
  assert.throws(() => E.hostHammer(s), /clock decides/);
  assert.equal(s.current.bidder, a.id, 'the bid stands');
  // The clock still sells it.
  E.hammer(s);
  assert.equal(s.current, null);
  // A player nobody bid on can still be marked unsold by the host.
  E.nextPlayer(s);
  E.hostHammer(s);
  assert.equal(s.last.result, 'unsold');
});

test('retention slabs and the RTM sequence', () => {
  const s = setup();
  const [csk, mi] = s.teams;
  E.openRetention(s);
  assert.throws(() => E.setRetentions(s, csk.id, [byName(s, 'Rohit Sharma').id]), /not in your squad/);
  E.setRetentions(
    s,
    csk.id,
    ['Sanju Samson', 'Ayush Mhatre', 'Ruturaj Gaikwad'].map((n) => byName(s, n).id),
  );
  assert.equal(E.spent(s, csk.id), 1800 + 400 + 1400);
  assert.equal(csk.rtmLeft, 3);
  E.lockRetention(s, mi.id, true);
  E.startAuction(s);
  block(s, 'Shivam Dube');
  E.placeBid(s, mi.id, 200, 0);
  E.hammer(s, 0);
  assert.equal(s.current.stage, 'rtm_offer');
  E.rtmUse(s, csk.id, 0);
  E.rtmRaise(s, mi.id, 900, 0);
  E.rtmMatch(s, csk.id, 0);
  assert.equal(byName(s, 'Shivam Dube').soldTo, csk.id);
  assert.equal(byName(s, 'Shivam Dube').price, 900);
  assert.equal(csk.rtmLeft, 2);
});

test('a whole auction runs to the end, with one accelerated round', () => {
  const s = setup({ rtmEnabled: false });
  E.startAuction(s);
  let now = 0;
  const run = () => {
    for (let guard = 0; guard < 2000 && s.phase === 'live'; guard++) {
      if (!s.current) {
        E.nextPlayer(s, now);
        continue;
      }
      const t = s.teams[guard % 2];
      const p = s.players.find((x) => x.id === s.current.playerId);
      if (guard % 3 && !E.blockReason(s, t.id, p, E.nextBid(s))) E.placeBid(s, t.id, E.nextBid(s), now);
      E.hammer(s, (now += 1000));
    }
  };
  run();
  assert.equal(s.phase, 'accel_select');
  E.pickAccelerated(
    s,
    s.teams[0].id,
    s.players.filter(E.canReturn).map((p) => p.id),
  );
  E.startAccelerated(s, now);
  run();
  assert.equal(s.phase, 'accel_select');
  for (const t of s.teams) {
    assert.ok(E.remaining(s, t.id) >= 0);
    assert.ok(E.squadOf(s, t.id).length <= 25);
    assert.ok(E.squadOf(s, t.id).filter((p) => p.overseas).length <= 8);
  }
  E.finish(s);
});

test('excel export restores the exact state and never overwrites', async () => {
  const s = setup();
  E.startAuction(s);
  block(s, 'Virat Kohli');
  E.placeBid(s, s.teams[0].id, 200, 0);
  const file = await exportSession(s);
  assert.deepEqual(await importSession(file, []), JSON.parse(JSON.stringify(s)));
  const copy = await importSession(file, [s]);
  assert.notEqual(copy.id, s.id);
  await assert.rejects(importSession(Buffer.from('nope'), []), /not a readable/);
});

test('server: join, permissions, bidding and restart recovery', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  let server = startServer({ port: 0, dataDir: dir });
  let base = `http://localhost:${await server.ready}`;
  const post = async (url, body, headers = {}) => {
    const r = await fetch(base + url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const tunnel = { 'cf-connecting-ip': '9.9.9.9' };
  const sockets = [];
  const connect = (token) =>
    new Promise((ok, bad) => {
      const c = io(base, { auth: { token }, transports: ['websocket'], reconnection: false });
      sockets.push(c);
      c.once('state', (state) => ok({ c, state }));
      c.once('connect_error', bad);
    });
  const act = (c, type, args) => c.timeout(2000).emitWithAck('act', type, args);

  const { code } = await post('/api/sessions', { teams: ['CSK', 'MI'] });
  const theirs = await post('/api/sessions', { teams: ['RR'] }, tunnel);
  assert.ok(theirs.code && theirs.hostPin, 'friends can create an auction and host it');
  const {
    teams: [rr],
  } = await (await fetch(`${base}/api/room/${theirs.code}`)).json();
  assert.equal((await post('/api/join', { code: theirs.code, teamId: rr.id }, tunnel)).status, 401);
  assert.ok((await post('/api/join', { code: theirs.code, teamId: rr.id, hostPin: theirs.hostPin }, tunnel)).token);
  for (let i = 0; i < 4; i++) await post('/api/sessions', {}, tunnel);
  assert.equal((await post('/api/sessions', {}, tunnel)).status, 429, 'but not without limit');
  assert.equal((await fetch(`${base}/api/sessions`, { headers: tunnel })).status, 403, 'and cannot list or delete them');
  const hostToken = (await post('/api/join', { code, name: 'H' })).token;
  const host = await connect(hostToken);
  const mi = host.state.teams[1];
  assert.equal((await post('/api/join', { code, teamId: mi.id, pin: '00000' }, tunnel)).status, 401);
  const friendToken = (await post('/api/join', { code, teamId: mi.id, pin: mi.pin, name: 'F' }, tunnel)).token;
  const friend = await connect(friendToken);
  assert.equal(friend.state.hostPin, undefined);
  assert.ok(friend.state.teams.every((t) => t.pin === undefined));
  assert.equal((await act(friend.c, 'pause')).error, 'Host only');
  assert.ok((await act(host.c, 'retention.open')).ok);
  assert.ok((await act(host.c, 'start')).ok);
  const fresh = await connect(friendToken);
  assert.equal(fresh.state.phase, 'live');
  assert.ok((await act(friend.c, 'bid', { amount: fresh.state.nextBid })).ok);
  assert.equal((await act(friend.c, '__proto__')).error, 'Unknown action');

  for (let i = 0; i < 10; i++) await post('/api/join', { code, teamId: mi.id, pin: 'x' }, tunnel);
  assert.equal((await post('/api/join', { code, teamId: mi.id, pin: mi.pin }, tunnel)).status, 429);

  sockets.splice(0).forEach((c) => c.close());
  await server.close();
  server = startServer({ port: 0, dataDir: dir });
  base = `http://localhost:${await server.ready}`;
  const back = await connect(friendToken);
  assert.equal(back.state.paused, true);
  assert.equal(back.state.current.bidder, mi.id);
  sockets.forEach((c) => c.close());
  await server.close();
  rmSync(dir, { recursive: true, force: true });
});

test('server: who is here (live, away, offline) and drop alerts for the host', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const server = startServer({ port: 0, dataDir: dir, dropGraceMs: 80 });
  const base = `http://localhost:${await server.ready}`;
  // Teams join from "elsewhere" (a tunnel address): a request from this machine counts as the host.
  const post = (url, body, remote) =>
    fetch(base + url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(remote ? { 'cf-connecting-ip': '9.9.9.9' } : {}) },
      body: JSON.stringify(body),
    }).then((r) => r.json());
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const sockets = [];
  const connect = (token, away = false) =>
    new Promise((ok, bad) => {
      const c = io(base, { auth: { token, away }, transports: ['websocket'], reconnection: false });
      const alerts = [];
      c.on('alert', (a) => alerts.push(a.text));
      let last;
      c.on('state', (v) => (last = v));
      sockets.push(c);
      c.once('state', () => ok({ c, alerts, state: () => last }));
      c.once('connect_error', bad);
    });
  const act = (c, type, args) => c.timeout(2000).emitWithAck('act', type, args);
  const status = (who, short) => who.state().teams.find((t) => t.short === short);

  try {
    const { code } = await post('/api/sessions', { teams: ['CSK', 'MI'] });
    const host = await connect((await post('/api/join', { code, name: 'H' })).token);
    const [csk, mi] = host.state().teams;
    const joinTeam = (t, name) => post('/api/join', { code, teamId: t.id, pin: t.pin, name }, true).then((r) => r.token);
    const miToken = await joinTeam(mi, 'Rohan');
    const a = await connect(miToken);
    await wait(50);
    assert.equal(status(host, 'MI').status, 'live');
    assert.deepEqual(status(host, 'MI').people, [{ name: 'Rohan', away: false }]);
    assert.equal(status(a, 'CSK').status, 'offline', 'every team sees every team');
    assert.equal(host.state().hostHere, 'live');

    a.c.emit('presence', { away: true });
    await wait(400);
    assert.equal(status(host, 'MI').status, 'away', 'app in the background');
    const b = await connect(miToken);
    await wait(50);
    assert.equal(status(host, 'MI').status, 'live', 'a second device on screen makes the team live');
    b.c.close();
    await wait(50);
    assert.equal(status(host, 'MI').status, 'away');

    // Alerts are off by default, and only in a running auction.
    assert.ok((await act(host.c, 'retention.open')).ok);
    assert.ok((await act(host.c, 'start')).ok);
    a.c.close();
    await wait(200);
    assert.equal(status(host, 'MI').status, 'offline');
    assert.deepEqual(host.alerts, [], 'no alerts unless the host turns them on');

    assert.ok((await act(host.c, 'settings.save', { dropAlerts: true })).ok);
    const c1 = await connect(miToken);
    c1.c.close();
    const c2 = await connect(miToken); // a refresh inside the grace period says nothing
    await wait(200);
    assert.deepEqual(host.alerts, []);
    c2.c.close();
    await wait(200);
    assert.deepEqual(host.alerts, ['MI went offline']);
    const friend = await connect(await joinTeam(csk, 'Aman'));
    await connect(miToken);
    await wait(50);
    assert.deepEqual(host.alerts, ['MI went offline', 'MI is back']);
    assert.deepEqual(friend.alerts, [], 'only the host is told');
  } finally {
    sockets.forEach((c) => c.close());
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
