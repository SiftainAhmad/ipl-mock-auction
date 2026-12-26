// Behaviour that matters once the app runs on a public server behind a reverse proxy.
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';
import ExcelJS from 'exceljs';
import { startServer } from '../server/index.js';
import { loadConfig } from '../server/config.js';
import { issueAdminToken, verifyAdminToken, sameSecret } from '../server/auth.js';
import { openStore } from '../server/store.js';
import * as E from '../server/engine.js';
import { RUBRIC } from '../server/judge.js';

const KEY = 'k'.repeat(40);
// A server as it runs in production: behind one proxy, no laptop admin, admin key set.
async function serverLike(extra = {}) {
  const dir = extra.dataDir || mkdtempSync(join(tmpdir(), 'auction-'));
  const server = startServer({ port: 0, dataDir: dir, trustProxy: 1, localAdmin: false, adminKey: KEY, ...extra });
  const base = `http://localhost:${await server.ready}`;
  const call = async (url, { body, headers = {}, method = body ? 'POST' : 'GET' } = {}) => {
    const r = await fetch(base + url, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body && JSON.stringify(body),
    });
    return { status: r.status, headers: r.headers, body: await r.json().catch(() => ({})) };
  };
  return {
    dir,
    base,
    server,
    call,
    stop: async () => {
      await server.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('config: production refuses to start without a strong admin key and an https address', () => {
  assert.throws(() => loadConfig({ NODE_ENV: 'production' }), /ADMIN_KEY/);
  assert.throws(() => loadConfig({ NODE_ENV: 'production', ADMIN_KEY: KEY, PUBLIC_URL: 'http://x' }), /PUBLIC_URL/);
  const ok = loadConfig({
    NODE_ENV: 'production',
    ADMIN_KEY: KEY,
    PUBLIC_URL: 'https://a.example.com/',
    TRUST_PROXY: '1',
    IDLE_DAYS: '30',
  });
  assert.equal(ok.localAdmin, false);
  assert.equal(ok.trustProxy, 1);
  assert.equal(ok.publicUrl, 'https://a.example.com');
  assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT/);
  assert.equal(loadConfig({}).localAdmin, true, 'the laptop stays admin by default');
});

test('auth: admin tokens are signed, expire, and die when the key changes', () => {
  const t = issueAdminToken(KEY, 1000);
  assert.ok(verifyAdminToken(KEY, t, 2000));
  assert.ok(!verifyAdminToken('another key'.repeat(4), t, 2000));
  assert.ok(!verifyAdminToken(KEY, t, 1000 + 31 * 86400000), 'expired');
  assert.ok(!verifyAdminToken(KEY, `${Number(t.split('.')[0]) + 1}.${t.split('.')[1]}`, 2000), 'tampered expiry');
  assert.ok(!verifyAdminToken('', t, 2000));
  assert.ok(sameSecret('1234', '1234'));
  assert.ok(!sameSecret('', ''), 'an empty secret never matches');
});

test('server: health check, headers, noindex and admin sign-in', async () => {
  const { call, stop } = await serverLike();
  try {
    const health = await call('/healthz');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');
    assert.match(health.headers.get('content-security-policy'), /default-src 'self'/);
    assert.equal(health.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.equal(health.headers.get('x-powered-by'), null);

    // Nobody is admin just for reaching the app.
    assert.equal((await call('/api/meta')).body.admin, false);
    assert.equal((await call('/api/sessions')).status, 403);

    assert.equal((await call('/api/admin/login', { body: { key: 'wrong' } })).status, 401);
    const {
      body: { token },
    } = await call('/api/admin/login', { body: { key: KEY } });
    const admin = { 'x-admin-token': token };
    assert.equal((await call('/api/meta', { headers: admin })).body.admin, true);
    assert.equal((await call('/api/sessions', { headers: admin })).status, 200);
    assert.equal((await call('/api/sessions', { headers: { 'x-admin-token': `${token}x` } })).status, 403);
  } finally {
    await stop();
  }
});

test('server: rate limits use the real visitor IP from the proxy', async () => {
  const { call, stop } = await serverLike();
  try {
    const from = (ip) => ({ 'X-Forwarded-For': ip });
    for (let i = 0; i < 5; i++)
      assert.equal((await call('/api/admin/login', { body: { key: 'x' }, headers: from('1.1.1.1') })).status, 401);
    assert.equal((await call('/api/admin/login', { body: { key: KEY }, headers: from('1.1.1.1') })).status, 429, 'blocked after 5 tries');
    assert.equal((await call('/api/admin/login', { body: { key: KEY }, headers: from('2.2.2.2') })).status, 200, 'other visitors are not');
    // A faked Cloudflare header no longer lets anyone dodge the limit.
    for (let i = 0; i < 5; i++)
      await call('/api/sessions', { body: {}, headers: { ...from('3.3.3.3'), 'cf-connecting-ip': `9.9.9.${i}` } });
    assert.equal((await call('/api/sessions', { body: {}, headers: from('3.3.3.3') })).status, 429);
  } finally {
    await stop();
  }
});

test('server: auctions idle for IDLE_DAYS are removed, with a last copy kept', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const store = openStore(dir);
  const old = E.createSession({ teams: ['CSK'] });
  const fresh = E.createSession({ teams: ['MI'] });
  store.save(old);
  store.save(fresh);
  store.close();
  // Age the first one by 40 days.
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(dir, 'auction.db'));
  db.prepare('UPDATE sessions SET updated = ? WHERE id = ?').run(Date.now() - 40 * 86400000, old.id);
  db.close();

  const server = startServer({ port: 0, dataDir: dir, idleDays: 30, localAdmin: true });
  const base = `http://localhost:${await server.ready}`;
  const codes = (await (await fetch(`${base}/api/sessions`)).json()).map((s) => s.code);
  assert.deepEqual(codes, [fresh.code]);
  assert.ok(existsSync(join(dir, 'backups', `${old.code}.json`)));
  await server.close();
  rmSync(dir, { recursive: true, force: true });
});

// A finished auction with two full squads, saved before the server starts.
function finishedAuction(dir) {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  s.players
    .filter((p) => !p.overseas)
    .slice(0, 30)
    .forEach((p, i) => Object.assign(p, { soldTo: s.teams[i % 2].id, status: 'sold', price: 100 }));
  s.phase = 'finished';
  const store = openStore(dir);
  store.save(s);
  store.close();
  return s;
}
async function hostSocket(app, s) {
  const { body } = await app.call('/api/join', { body: { code: s.code, hostPin: s.hostPin } });
  const socket = io(app.base, { auth: { token: body.token }, transports: ['websocket'], reconnection: false });
  const seen = {};
  socket.on('state', (state) => (seen.state = state));
  await new Promise((ok, bad) => socket.once('state', ok).once('connect_error', bad));
  return { socket, seen, act: (type, args) => socket.timeout(2000).emitWithAck('act', type, args) };
}

test('ranking: cancelling it really reopens the Playing 12s', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = finishedAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  const host = await hostSocket(app, s);
  t.after(() => host.socket.close());
  assert.ok((await host.act('judge.start')).ok);
  assert.equal(host.seen.state.verdict.status, 'awaiting');
  assert.ok((await host.act('judge.cancel')).ok);
  assert.equal(host.seen.state.verdict, null);
});

test('ranking: nobody sees a score before it is published, then everyone sees all of it', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = finishedAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  const host = await hostSocket(app, s);
  const { body } = await app.call('/api/join', { body: { code: s.code, teamId: s.teams[1].id, pin: s.teams[1].pin, name: 'Friend' } });
  const friend = io(app.base, { auth: { token: body.token }, transports: ['websocket'], reconnection: false });
  t.after(() => (host.socket.close(), friend.close()));
  let seen;
  friend.on('state', (state) => (seen = state));
  await new Promise((ok) => friend.once('state', ok));

  assert.ok((await host.act('judge.start')).ok);
  assert.match((await host.act('judge.publish')).error, /at least one answer/);
  const parts = Object.fromEntries(RUBRIC.flatMap((r) => r.parts.map((p) => [p.key, [70, [], 'secret why']])));
  const text = JSON.stringify({ teams: ['CSK', 'MI'].map((team) => ({ team, reason: 'secret', ...parts })), verdict: 'secret' });
  assert.match((await host.act('judge.paste', { ai: 'nope', text })).error, /which AI/);
  assert.ok((await host.act('judge.paste', { ai: 'claude', text })).ok);
  assert.ok(host.seen.state.verdict.answered.claude);
  assert.doesNotMatch(JSON.stringify(host.seen.state.verdict), /secret/, 'the host has a team too');
  const before = await new Promise((ok) => friend.timeout(2000).emit('act', 'judge.publish', {}, (_e, r) => ok(r)));
  assert.match(before.error, /Host only/);
  assert.deepEqual(Object.keys(seen.verdict).sort(), ['startedAt', 'status']);

  assert.ok((await host.act('judge.publish')).ok);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(seen.verdict.ranking.length, 2);
  assert.equal(seen.verdict.ranking[0].byAI[0].ai, 'claude');
  assert.equal((await fetch(`${app.base}/api/export`, { headers: { 'x-token': body.token } })).status, 200);
  // A token in the URL is refused: URLs end up in browser history and server logs.
  assert.equal((await fetch(`${app.base}/api/export?token=${body.token}`)).status, 403);
  // Nobody's room is advertised to strangers.
  assert.equal((await fetch(`${app.base}/api/current`)).status, 404);

  // Opening the answers again hides the ranking and keeps them.
  assert.ok((await host.act('judge.start')).ok);
  assert.ok(host.seen.state.verdict.answered.claude);
  assert.equal(host.seen.state.verdict.ranking, undefined);
});

test('tunnels: behind ngrok, made-up headers do not dodge the PIN limit', async (t) => {
  const app = await serverLike({ trustProxy: false });
  t.after(app.stop);
  app.server.setTunnel('forwarded');
  const { code } = (await app.call('/api/sessions', { body: {} })).body;
  const guess = (i, real) =>
    app.call('/api/join', {
      body: { code, hostPin: 'wrong' },
      headers: { 'cf-connecting-ip': `8.8.8.${i}`, 'x-forwarded-for': `7.7.7.${i}, ${real}` },
    });
  for (let i = 0; i < 8; i++) assert.equal((await guess(i, '1.1.1.1')).status, 401);
  assert.equal((await guess(9, '1.1.1.1')).status, 429, 'same visitor, new fake headers');
  assert.equal((await guess(10, '2.2.2.2')).status, 401, 'another visitor is not affected');
});

// A live auction with a player on the block, saved before the server starts.
function liveAuction(dir) {
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.startAuction(s);
  E.nextPlayer(s);
  const store = openStore(dir);
  store.save(s);
  store.close();
  return s;
}
// The server pauses a live auction it reloads, so the host resumes it first.
async function resumed(app, s) {
  const host = await hostSocket(app, s);
  assert.ok((await host.act('resume')).ok);
  host.socket.close();
}
async function teamSocket(app, s, i) {
  const { body } = await app.call('/api/join', { body: { code: s.code, teamId: s.teams[i].id, pin: s.teams[i].pin, name: `Team ${i}` } });
  const socket = io(app.base, { auth: { token: body.token }, transports: ['websocket'], reconnection: false });
  const seen = { states: 0 };
  socket.on('state', (state) => Object.assign(seen, { state, states: seen.states + 1 }));
  await new Promise((ok, bad) => socket.once('state', ok).once('connect_error', bad));
  return { socket, seen, act: (type, args) => socket.timeout(2000).emitWithAck('act', type, args) };
}

test('connection: a phone coming back gets the current player at once', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = liveAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  const phone = await teamSocket(app, s, 0);
  t.after(() => phone.socket.close());
  const before = phone.seen.states;
  assert.deepEqual(await phone.socket.timeout(1000).emitWithAck('sync'), { ok: true });
  assert.ok(phone.seen.states > before, 'sync sends a fresh state');
  assert.equal(phone.seen.state.current.playerId, s.current.playerId);
});

test('connection: a refused tap brings the screen up to date', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = liveAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  await resumed(app, s);
  const a = await teamSocket(app, s, 0);
  const b = await teamSocket(app, s, 1);
  t.after(() => (a.socket.close(), b.socket.close()));
  const price = a.seen.state.nextBid;
  assert.ok((await a.act('bid', { amount: price })).ok);
  const before = b.seen.states;
  // b taps the old price, as a phone that missed the update would.
  assert.match((await b.act('bid', { amount: price })).error, /price moved/);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.ok(b.seen.states > before);
  assert.equal(b.seen.state.current.bid, price);
});

test('speed: a bid is confirmed and reaches the other team well under 300 ms', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = liveAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  await resumed(app, s);
  const a = await teamSocket(app, s, 0);
  const b = await teamSocket(app, s, 1);
  t.after(() => (a.socket.close(), b.socket.close()));
  const times = [];
  for (let i = 0; i < 20; i++) {
    const [me, other] = i % 2 ? [b, a] : [a, b];
    const amount = me.seen.state.nextBid;
    const started = performance.now();
    const arrived = new Promise((ok) => other.socket.once('state', ok));
    const res = await me.act('bid', { amount });
    assert.ok(res.ok, `bid ${i}: ${res.error}`);
    await arrived;
    times.push(performance.now() - started);
  }
  times.sort((x, y) => x - y);
  const median = times[Math.floor(times.length / 2)];
  const p95 = times[Math.floor(times.length * 0.95) - 1];
  // The server's share of the 300 ms budget; the rest is each phone's network. The typical bid is
  // held to a tight bound; the slowest 5% get headroom, because a busy CI machine pauses at random.
  assert.ok(median < 50, `half of all bids took over ${median.toFixed(1)} ms`);
  assert.ok(p95 < 250, `5% of bids took over ${p95.toFixed(1)} ms`);
});

test('accelerated picks are private: teams see who has picked, not what', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = E.createSession({ teams: ['CSK', 'MI'] });
  E.selectPool(
    s,
    s.players.slice(0, 2).map((p) => p.id),
  );
  E.startAuction(s);
  while (s.phase === 'live') {
    E.nextPlayer(s, 0);
    if (s.current) E.hammer(s, 0);
  }
  const store = openStore(dir);
  store.save(s);
  store.close();
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  const a = await teamSocket(app, s, 0);
  const b = await teamSocket(app, s, 1);
  const host = await hostSocket(app, s);
  t.after(() => (a.socket.close(), b.socket.close(), host.socket.close()));
  const secret = s.players[0].id;
  assert.ok((await a.act('accel.pick', { ids: [secret] })).ok);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.deepEqual(a.seen.state.accel.mine, [secret]);
  assert.deepEqual(b.seen.state.accel.picked, [s.teams[0].id]);
  assert.equal(b.seen.state.accel.mine, null);
  assert.doesNotMatch(JSON.stringify(b.seen.state.accel), new RegExp(secret));
  assert.equal(b.seen.state.accel.total, undefined);
  assert.equal(host.seen.state.accel.total, 1);
  assert.ok((await host.act('accel')).ok);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(host.seen.state.phase, 'live');
});

test('a Playing 12 drafted during the auction stays private, on screen and in Excel', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = finishedAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  const host = await hostSocket(app, s);
  const a = await teamSocket(app, s, 0);
  const b = await teamSocket(app, s, 1);
  t.after(() => (host.socket.close(), a.socket.close(), b.socket.close()));
  const mine = s.players.filter((p) => p.soldTo === s.teams[0].id).map((p) => p.id);
  assert.ok((await a.act('xi.save', { ids: mine.slice(0, 2), captain: mine[0] })).ok);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.deepEqual(a.seen.state.xi[s.teams[0].id].ids.filter(Boolean), mine.slice(0, 2));
  for (const other of [b, host]) {
    assert.deepEqual(other.seen.state.xi[s.teams[0].id], { locked: false }, 'only "not locked" is visible');
    assert.equal(other.seen.state.xiRevealed, false);
  }
  // The host cannot pick for, or peek at, another team.
  assert.match((await host.act('xi.save', { teamId: s.teams[0].id, ids: [] })).error, /not in a team/);
  const { body } = await app.call('/api/join', { body: { code: s.code, hostPin: s.hostPin } });
  const xlsx = Buffer.from(await (await fetch(`${app.base}/api/export`, { headers: { 'x-token': body.token } })).arrayBuffer());
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx);
  const restore = JSON.parse(
    wb
      .getWorksheet('_restore')
      .getSheetValues()
      .slice(1)
      .map((r) => r[1])
      .join(''),
  );
  assert.deepEqual(restore.xi, {}, "the host's file has no other team's draft");
});

test('votes go to teams that have joined; finishing is only by vote', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const s = liveAuction(dir);
  const app = await serverLike({ dataDir: dir });
  t.after(app.stop);
  const host = await hostSocket(app, s);
  const a = await teamSocket(app, s, 0); // only CSK has joined
  t.after(() => (host.socket.close(), a.socket.close()));
  assert.match((await host.act('finish')).error, /Unknown action/);
  assert.ok((await host.act('vote.propose', { kind: 'finish' })).ok);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.deepEqual(a.seen.state.vote.voters, [s.teams[0].id]);
  assert.ok((await a.act('vote.cast', { agree: true })).ok);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(a.seen.state.phase, 'finished');
});

test('search engines and AI assistants can read the public pages, never the API', async () => {
  const { base, call, stop } = await serverLike();
  try {
    const home = await fetch(base + '/');
    const page = await home.text();
    assert.equal(home.headers.get('x-robots-tag'), null, 'the home page may be indexed');
    assert.doesNotMatch(page, /noindex/);
    assert.match(page, /<title>Auction Room: IPL-Style Cricket Auction Game for Friends<\/title>/);
    assert.match(page, /<meta property="og:image" content="https:\/\/auction\.siftainahmad\.com\/og-image\.png"/);
    assert.match(page, /no\s+matchmaking with strangers/, 'readable text without JavaScript');
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@type'], 'WebApplication');
    assert.equal(ld.isAccessibleForFree, true);
    assert.equal((await call('/api/meta')).headers.get('x-robots-tag'), 'noindex, nofollow');
    const robots = await (await fetch(base + '/robots.txt')).text();
    assert.match(robots, /Disallow: \/api\//);
    assert.match(robots, /Sitemap: https:\/\/auction\.siftainahmad\.com\/sitemap\.xml/);
    assert.match(await (await fetch(base + '/sitemap.xml')).text(), /<loc>https:\/\/auction\.siftainahmad\.com\/<\/loc>/);
    assert.match(await (await fetch(base + '/llms.txt')).text(), /^# Auction Room/);
    assert.equal((await fetch(base + '/og-image.png')).headers.get('content-type'), 'image/png');
  } finally {
    await stop();
  }
});

test('the How to play guide is a real page with steps, an FAQ and the ranking', async () => {
  const { base, stop } = await serverLike();
  try {
    const res = await fetch(base + '/how-to-play/');
    assert.equal(res.status, 200);
    const page = await res.text();
    assert.match(page, /<title>How to Play Auction Room: IPL-Style Cricket Auction Guide<\/title>/);
    assert.match(page, /id="winner"/, 'the AI ranking has its own section');
    const blocks = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.deepEqual(
      blocks.map((b) => b['@type']),
      ['VideoObject', 'HowTo', 'FAQPage'],
    );
    assert.equal(blocks[1].step.at(-1).name, 'Crown the winner');
    assert.match(page, /id="settings"/, 'every host setting is explained');
    for (const shown of ['12 s', '10 s', '4 s']) assert.ok(page.includes(`<td>${shown}</td>`), `the guide lists the ${shown} default`);
    assert.match(page, /<video[^>]*data-src="\/media\/walkthrough\.mp4"[^>]*data-src-upright="\/media\/walkthrough-upright\.mp4"/);
    assert.doesNotMatch(page, /<video[^>]*\sloop[\s>]/, 'the walkthrough plays once by itself, then only when tapped');
    // Both cuts stream in ranges with sound, and each has its poster.
    for (const name of ['walkthrough', 'walkthrough-upright']) {
      const clip = await fetch(`${base}/media/${name}.mp4`, { headers: { Range: 'bytes=0-1023' } });
      assert.equal(clip.status, 206, 'phones stream the video in ranges');
      assert.equal(clip.headers.get('content-type'), 'video/mp4');
      assert.equal((await fetch(`${base}/media/${name}-poster.jpg`)).headers.get('content-type'), 'image/jpeg');
    }
  } finally {
    await stop();
  }
});

test('a new auction starts from a ready-made player list', async () => {
  const { base, stop } = await serverLike();
  try {
    const meta = await (await fetch(base + '/api/meta')).json();
    assert.deepEqual(
      meta.presets.map((x) => x.id),
      ['top', 'all'],
    );
    const top = meta.presets[0];
    assert.ok(top.players < meta.presets[1].players && top.sets.includes('bowl6'));
    const create = (preset) =>
      fetch(base + '/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teams: ['CSK', 'MI'], preset }),
      });
    assert.equal((await create('top')).status, 200);
    const bad = await create('everyone');
    assert.equal(bad.status, 400);
    assert.match((await bad.json()).error, /Unknown player list/);
  } finally {
    await stop();
  }
});

test('player stats are served as JSON for the room to load on demand', async () => {
  const { base, stop } = await serverLike();
  try {
    const res = await fetch(base + '/data/player-stats.json');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.ok((await res.json()).players['Jasprit Bumrah'].ipl.w > 150);
  } finally {
    await stop();
  }
});

test('the app can be installed on a phone: manifest and icons are served', async () => {
  const { base, stop } = await serverLike();
  try {
    const page = await (await fetch(base + '/')).text();
    assert.match(page, /<link rel="manifest" href="\/manifest.webmanifest"/);
    const manifest = await (await fetch(base + '/manifest.webmanifest')).json();
    assert.equal(manifest.display, 'standalone');
    for (const icon of manifest.icons) assert.equal((await fetch(base + icon.src)).headers.get('content-type'), 'image/png', icon.src);
  } finally {
    await stop();
  }
});

test('the store sorts large auctions without a temp file (the container filesystem is read-only)', () => {
  // A child process whose temp folders do not exist: any spill to disk fails as in production.
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const nowhere = join(dir, 'no-such-folder');
  const script = `
    import { openStore } from ${JSON.stringify(new URL('../server/store.js', import.meta.url).href)};
    const store = openStore(${JSON.stringify(dir)});
    const big = 'x'.repeat(600_000);
    for (let i = 0; i < 8; i++) store.save({ id: 's' + i, code: 'C' + i, filler: big });
    console.log(store.all().length);`;
  const env = { ...process.env, SQLITE_TMPDIR: nowhere, TMPDIR: nowhere, TMP: nowhere, TEMP: nowhere };
  const out = execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--input-type=module', '-e', script], {
    env,
    encoding: 'utf8',
  });
  assert.equal(out.trim(), '8');
});

test('home page: a room tells how many teams joined, and a signed-in device its own role', async (t) => {
  const app = await serverLike();
  t.after(app.stop);
  const { code, hostPin } = (await app.call('/api/sessions', { body: { teams: ['CSK', 'MI', 'RCB'] } })).body;
  const room = () => app.call(`/api/room/${code}`).then((r) => r.body);
  assert.equal((await room()).joined, 0);
  assert.equal((await room()).you, undefined, 'nobody signed in, no role');

  // The host gets the team PINs, then a friend joins one team.
  const host = (await app.call('/api/join', { body: { code, hostPin } })).body.token;
  const me = (await app.call(`/api/room/${code}`, { headers: { 'x-token': host } })).body.you;
  assert.deepEqual(me, { team: null, host: true });
  assert.equal((await room()).joined, 0, 'the host alone is not a team');

  const hostSock = io(app.base, { auth: { token: host }, transports: ['websocket'], reconnection: false });
  const state = await new Promise((ok, bad) => hostSock.once('state', ok).once('connect_error', bad));
  hostSock.close();
  const team = state.teams.find((x) => x.short === 'MI');
  const friend = (await app.call('/api/join', { body: { code, teamId: team.id, pin: team.pin, name: 'F' } })).body.token;
  assert.equal((await room()).joined, 1);
  assert.deepEqual((await app.call(`/api/room/${code}`, { headers: { 'x-token': friend } })).body.you, { team: team.id, host: false });

  // A sign-in from another room says nothing about this one.
  const other = (await app.call('/api/sessions', { body: { teams: ['CSK', 'MI'] } })).body;
  assert.equal((await app.call(`/api/room/${other.code}`, { headers: { 'x-token': friend } })).body.you, undefined);
});
