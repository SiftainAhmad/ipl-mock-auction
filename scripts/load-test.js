// Load test: many auctions bidding at once, the way a busy evening would look.
//   npm run load                                   10 auctions, 20 phones each, 25 seconds
//   npm run load -- --auctions 20 --seconds 40
// It starts its own server on a temporary database, so saved games are never touched.
// Measured: from the moment a phone sends a bid until the LAST phone in that auction shows it.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { io } from 'socket.io-client';
import * as E from '../server/engine.js';
import { openStore } from '../server/store.js';
import { root } from '../server/config.js';

const { values } = parseArgs({
  options: {
    auctions: { type: 'string', default: '10' },
    seconds: { type: 'string', default: '25' },
    gap: { type: 'string', default: '700' }, // ms between bids inside one auction
    port: { type: 'string', default: '3100' },
    target: { type: 'string', default: '300' }, // p95 goal in ms
  },
});
const [AUCTIONS, SECONDS, GAP, PORT, TARGET] = ['auctions', 'seconds', 'gap', 'port', 'target'].map((k) => Number(values[k]));
const TEAMS = ['CSK', 'MI', 'RCB', 'KKR', 'SRH', 'RR', 'DC', 'PBKS', 'GT', 'LSG'];
const LOG_ENTRIES = 2400; // what a real finished evening had; the log is copied and saved on every action
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const base = `http://localhost:${PORT}`;

// 1. Late-game auctions, written straight to the database before the server starts.
const dir = mkdtempSync(join(tmpdir(), 'auction-load-'));
const store = openStore(dir);
const games = Array.from({ length: AUCTIONS }, (_, i) => {
  const s = E.createSession({ name: `Load ${i + 1}`, teams: TEAMS });
  if (s.teams.length !== 10) throw new Error(`expected 10 teams, got ${s.teams.length}`);
  for (let n = 0; n < LOG_ENTRIES; n++) E.note(s, 'bid', `Team ${n % 10} bid ₹${n / 100} Cr for a player with a long name`);
  store.save(s);
  return s;
});
store.close();

// 2. The server, as its own process like in real life.
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', join(root, 'server/index.js')], {
  env: { ...process.env, NODE_ENV: 'development', PORT: String(PORT), DATA_DIR: dir, TRUST_PROXY: '', IDLE_DAYS: '0' },
  stdio: ['ignore', 'ignore', 'inherit'],
});
const exited = new Promise((ok) => server.once('exit', ok));

const times = [];
let refused = 0;
let lost = 0;
let bytes = 0;

async function join1(s, body) {
  const r = await fetch(`${base}/api/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: s.code, ...body }),
  });
  const { token, error } = await r.json();
  if (!token) throw new Error(`join failed: ${error}`);
  const socket = io(base, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
  await new Promise((ok, bad) => socket.once('state', ok).once('connect_error', bad));
  return socket;
}

// 20 connections: a host, 10 team owners, 8 co-owners and a TV.
async function play(s, until) {
  const host = await join1(s, { hostPin: s.hostPin, name: 'Host' });
  const owners = [];
  for (const t of s.teams) owners.push(await join1(s, { teamId: t.id, pin: t.pin, name: t.short }));
  const others = [await join1(s, { role: 'screen' })];
  for (const t of s.teams.slice(0, 8)) others.push(await join1(s, { teamId: t.id, pin: t.pin, name: 'Co' }));
  const everyone = [host, ...owners, ...others];

  let state;
  let pending = null; // the bid being timed
  everyone.forEach((socket, i) => {
    socket.on('state', (next) => {
      if (i === 0) state = next;
      const c = next.current;
      if (pending && c?.playerId === pending.playerId && c.bid >= pending.amount && pending.waiting.delete(i) && !pending.waiting.size)
        pending.done(performance.now() - pending.sent);
    });
    if (i === 1) socket.io.engine.on('packet', ({ data }) => (bytes += data?.length || 0));
  });
  const act = (socket, type, args) => socket.timeout(10000).emitWithAck('act', type, args);
  return {
    connections: everyone.length,
    close: () => everyone.forEach((x) => x.close()),
    async run() {
      await act(host, 'start');
      await sleep(Math.random() * GAP); // auctions are not in step with each other
      let turn = 0;
      while (Date.now() < until()) {
        await sleep(GAP * (0.5 + Math.random()));
        const c = state.current;
        if (!c) {
          if (state.phase === 'live' && !state.nextAt) await act(host, 'next');
          continue;
        }
        if (c.stage !== 'bidding') continue; // RTM: its own clock resolves it
        if (c.history.length >= 12) {
          await act(host, 'hammer');
          continue;
        }
        const i = turn++ % 10;
        if (state.teams[i].id === c.bidder) continue;
        const amount = state.nextBid;
        const ms = new Promise((ok) => {
          pending = { playerId: c.playerId, amount, waiting: new Set(everyone.keys()), sent: performance.now(), done: ok };
        });
        const reply = await act(owners[i], 'bid', { amount });
        if (reply.error) refused++;
        else {
          const t = await Promise.race([ms, sleep(10000)]);
          t === undefined ? lost++ : times.push(t);
        }
        pending = null;
      }
    },
  };
}

let failed = false;
try {
  for (let i = 0; ; i++) {
    const up = await fetch(`${base}/healthz`).then((r) => r.ok).catch(() => false); // prettier-ignore
    if (up) break;
    if (i > 50 || server.exitCode !== null) throw new Error(`the server did not start on port ${PORT}`);
    await sleep(200);
  }
  let end = 0;
  const rooms = await Promise.all(games.map((s) => play(s, () => end)));
  const phones = rooms.reduce((n, r) => n + r.connections, 0);
  console.log(`${AUCTIONS} auctions, ${phones} connections, bidding for ${SECONDS} s...`);
  end = Date.now() + SECONDS * 1000;
  await Promise.all(rooms.map((r) => r.run()));
  rooms.forEach((r) => r.close());

  if (!times.length) throw new Error('no bid was accepted');
  times.sort((a, b) => a - b);
  const p = (q) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * q))]);
  console.log(`bids: ${times.length} (${(times.length / SECONDS).toFixed(1)} per second), refused by the rules: ${refused}, lost: ${lost}`);
  console.log(`until everyone sees a bid: median ${p(0.5)} ms, p95 ${p(0.95)} ms, p99 ${p(0.99)} ms, slowest ${p(1)} ms`);
  console.log(`data per phone: about ${Math.round(bytes / AUCTIONS / SECONDS / 1024)} KB per second`);
  failed = lost > 0 || p(0.95) > TARGET;
  console.log(failed ? `MISSED the target (p95 under ${TARGET} ms, nothing lost)` : `OK: p95 is under ${TARGET} ms`);
} catch (e) {
  failed = true;
  console.error(`Load test failed: ${e.message}`);
} finally {
  server.kill();
  await exited;
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
