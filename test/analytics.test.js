// Usage analytics: anonymous by design, never in the way of the game, readable only by the admin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';
import { startServer } from '../server/index.js';
import { issueAdminToken } from '../server/auth.js';
import { anonymizeIp, visitRow, toCsv, optedOut } from '../server/analytics.js';

const KEY = 'k'.repeat(40);
const DEVICE = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';

test('addresses lose the part that points at a home', () => {
  assert.equal(anonymizeIp('203.0.113.57'), '203.0.113.0');
  assert.equal(anonymizeIp('::ffff:198.51.100.9'), '198.51.100.0');
  assert.equal(anonymizeIp('2001:db8:85a3:8d3:1319:8a2e:370:7348'), '2001:db8:85a3::');
  assert.equal(anonymizeIp(undefined), null);
});

test('a visit keeps only what is needed, and cleans what the browser sent', () => {
  const row = visitRow(
    {
      device: DEVICE,
      page: 'room',
      ref: 'https://l.instagram.com/?u=https%3A%2F%2Fsecret.example%2Fprivate&e=me@example.com',
      utm: { source: 'instagram', campaign: 'creator1' },
      tz: 'Asia/Kolkata',
      lang: 'en-IN',
      screen: '412x915',
    },
    { ip: '203.0.113.57', ua: 'Mozilla/5.0 (Linux; Android 14)' },
  );
  assert.equal(row.ref, 'l.instagram.com', 'only the referring site, never its path or query');
  assert.equal(row.net, '203.0.113.0');
  assert.equal(row.utm_source, 'instagram');
  assert.equal(row.tz, 'Asia/Kolkata');
  assert.equal(visitRow({ device: 'not a device id!' }, {}).device, null);
  assert.ok(!JSON.stringify(row).includes('57'), 'no full address anywhere');
});

test('CSV is safe to open in a spreadsheet', () => {
  const csv = toCsv([{ at: 0, type: 'visit', ref: '=HYPERLINK("http://x")', ua: 'a, "b"' }]);
  assert.match(csv, /'=HYPERLINK/, 'a formula is turned into text');
  assert.match(csv, /"a, ""b"""/);
  assert.ok(optedOut({ dnt: '1' }) && optedOut({ 'sec-gpc': '1' }) && !optedOut({}));
});

test('visits, joins, time connected and actions are recorded; only the admin can download them', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'auction-'));
  const server = startServer({ port: 0, dataDir: dir, trustProxy: 1, localAdmin: false, adminKey: KEY });
  const base = `http://localhost:${await server.ready}`;
  t.after(async () => {
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const post = (url, body, headers = {}) =>
    fetch(base + url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device': DEVICE, ...headers },
      body: JSON.stringify(body),
    });

  assert.equal((await post('/api/t', { device: DEVICE, page: 'home', utm: { source: 'youtube' } })).status, 204);
  await post('/api/t', { device: DEVICE, page: 'home' }, { 'Sec-GPC': '1' }); // asked not to be tracked
  const { code, hostPin } = await (await post('/api/sessions', { teams: ['CSK', 'MI'] })).json();
  const { token } = await (await post('/api/join', { code, hostPin })).json();
  const socket = io(base, { auth: { token, device: DEVICE }, transports: ['websocket'], reconnection: false });
  await new Promise((ok) => socket.once('state', ok));
  assert.ok((await socket.timeout(2000).emitWithAck('act', 'start', {})).ok);
  socket.close();
  await new Promise((ok) => setTimeout(ok, 100));

  assert.equal((await fetch(`${base}/api/admin/events.csv`)).status, 403, 'not for players');
  const csv = await (await fetch(`${base}/api/admin/events.csv`, { headers: { 'x-admin-token': issueAdminToken(KEY) } })).text();
  const [head, ...rows] = csv.trim().split('\n');
  const col = head.split(',');
  const records = rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [col[i], v])));
  const types = records.map((r) => `${r.type}:${r.name || r.page}`);
  assert.deepEqual(types, ['visit:home', 'auction:created', 'join:host', 'action:start', 'presence:'], 'the opted-out visit is missing');
  assert.equal(records[0].utm_source, 'youtube');
  assert.ok(
    records.every((r) => r.device === DEVICE),
    'one anonymous device id ties them together',
  );
  assert.ok(Number(records.at(-1).ms) >= 0, 'how long the phone was connected');
});
