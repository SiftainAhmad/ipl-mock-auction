import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname, resolve } from 'node:path';
import { networkInterfaces } from 'node:os';
import * as E from './engine.js';
import { openStore } from './store.js';
import { exportSession, importSession, readPlayers, PLAYER_HEADERS } from './excel.js';
import { FRANCHISES, logoUrl } from './seed.js';
import * as XI from './xi.js';
import { judge, chatPrompt, parseChat, RUBRIC, PENALTY_UNLOCKED, MODEL, SCALE } from './judge.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Who is asking, behind any tunnel: Cloudflare's header, else the first forwarded address.
const clientIp = (req) => req.get('cf-connecting-ip') || String(req.get('x-forwarded-for') || '').split(',')[0].trim() || req.socket.remoteAddress;

export function startServer({ port = 3000, dataDir = join(root, 'data') } = {}) {
  const store = openStore(dataDir);
  const sessions = new Map();
  for (const s of store.all()) {
    E.recover(s);
    if (s.verdict?.status === 'running') Object.assign(s.verdict, { status: 'error', error: 'The app restarted while ranking. Start it again.' });
    sessions.set(s.id, s);
    store.save(s);
  }
  let shareUrl = '';

  const app = express();
  const http = createServer(app);
  const io = new Server(http, { maxHttpBufferSize: 1e5 });

  // "Local" = the laptop running the app. Tunnel traffic also arrives from 127.0.0.1,
  // so it is told apart by the Host header and the forwarding headers.
  const isLocal = (address, headers) => /^(::1|127\.|::ffff:127\.)/.test(address || '')
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(headers.host || '')
    && !headers['cf-connecting-ip'] && !headers['x-forwarded-for'];

  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN' });
    req.local = isLocal(req.socket.remoteAddress, req.headers);
    next();
  });
  app.use(express.static(join(root, 'public')));
  app.get('/vendor/htm.js', (_req, res) => res.sendFile(join(root, 'node_modules/htm/preact/standalone.module.js')));

  const summary = (s) => ({
    id: s.id, code: s.code, name: s.name, phase: s.phase, paused: s.paused, updatedAt: s.updatedAt,
    teams: s.teams.map((t) => ({ id: t.id, name: t.name, short: t.short, color: t.color, franchise: t.franchise })),
    sold: s.players.filter((p) => p.status === 'sold').length,
  });
  const byCode = (code) => [...sessions.values()].find((s) => s.code === String(code || '').toUpperCase());
  const bearer = (req) => {
    const t = store.token(req.get('x-token') || req.query.token);
    return t && sessions.get(t.session) ? t : null;
  };
  const localOnly = (req, res, next) => (req.local ? next() : res.status(403).json({ error: 'Only the host laptop can do this' }));
  // Browsers cannot send this content type cross-site without a preflight, which we never approve.
  const xlsxBody = express.raw({ type: 'application/octet-stream', limit: '8mb' });
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/meta', (req, res) => res.json({
    local: req.local, franchises: FRANCHISES.map(({ code, name, color, folder }) => ({ code, name, color, logo: logoUrl(folder) })),
    shareUrl: req.local ? shareUrl : '',
    lan: req.local ? Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => `http://${n.address}:${port}`) : [],
  }));
  // Public: the rules page reads the rubric from here, so it always matches what the judge uses.
  app.get('/api/ranking-rules', (_req, res) => res.json({
    rubric: RUBRIC, penaltyUnlocked: PENALTY_UNLOCKED, model: MODEL, scale: SCALE,
    xiSize: XI.XI_SIZE, overseasMax: XI.XI_OVERSEAS_MAX,
  }));
  app.get('/api/sessions', localOnly, (_req, res) => res.json(
    [...sessions.values()].sort((a, b) => b.updatedAt - a.updatedAt).map(summary)));
  app.get('/api/current', (_req, res) => {
    const s = [...sessions.values()].filter((x) => x.phase !== 'finished').sort((a, b) => b.updatedAt - a.updatedAt)[0];
    res.json({ code: s?.code || '' });
  });
  app.get('/api/room/:code', (req, res) => {
    const s = byCode(req.params.code);
    if (!s) return res.status(404).json({ error: 'No auction with that room code' });
    res.json(summary(s));
  });

  // Anyone with the public link may start an auction and becomes its host. Listing, importing and
  // deleting stay on the laptop, and the limits stop a leaked link from filling the disk.
  const created = new Map();
  app.post('/api/sessions', (req, res) => {
    if (!req.is('application/json')) return res.status(415).end();
    if (!req.local) {
      const ip = clientIp(req);
      const recent = (created.get(ip) || []).filter((t) => Date.now() - t < 3600000);
      if (recent.length >= 5 || sessions.size >= 60) return res.status(429).json({ error: 'Too many new auctions. Try again later.' });
      created.set(ip, [...recent, Date.now()]);
    }
    const s = E.createSession(req.body);
    sessions.set(s.id, s);
    store.save(s);
    res.json({ code: s.code, hostPin: s.hostPin });
  });
  app.delete('/api/sessions/:id', localOnly, (req, res) => {
    const s = sessions.get(req.params.id);
    if (s) {
      store.backup(s); // keep a last copy on disk
      store.remove(s.id);
      sessions.delete(s.id);
      io.to(s.id).emit('gone');
    }
    res.json({ ok: true });
  });
  app.post('/api/import', localOnly, xlsxBody, async (req, res, next) => {
    try {
      const s = await importSession(req.body, [...sessions.values()]);
      E.recover(s);
      sessions.set(s.id, s);
      store.save(s);
      res.json({ code: s.code });
    } catch (e) { next(e); }
  });

  // ---------- joining ----------
  const fails = new Map();
  app.post('/api/join', (req, res) => {
    const ip = clientIp(req);
    const recent = (fails.get(ip) || []).filter((t) => Date.now() - t < 60000);
    if (recent.length >= 8) return res.status(429).json({ error: 'Too many wrong PINs. Wait a minute.' });
    const { code, teamId, pin, name, hostPin, role } = req.body || {};
    const s = byCode(code);
    if (!s) return res.status(404).json({ error: 'No auction with that room code' });
    const wrong = () => {
      fails.set(ip, [...recent, Date.now()]);
      res.status(401).json({ error: 'Wrong PIN' });
    };
    let team = null;
    let host = false;
    if (role === 'screen') {
      // read-only: needs nothing but the room code
    } else {
      if (req.local) host = true;
      else if (hostPin) {
        if (String(hostPin) !== s.hostPin) return wrong();
        host = true;
      }
      if (teamId) {
        team = s.teams.find((t) => t.id === teamId);
        if (!team) return res.status(404).json({ error: 'Team not found' });
        if (!host && String(pin) !== team.pin) return wrong(); // the host sees every team PIN anyway
      }
      if (!team && !host) return res.status(400).json({ error: 'Pick a team' });
    }
    const token = randomUUID();
    const who = String(name || (host ? 'Host' : 'Guest')).trim().slice(0, 24);
    store.addToken(token, s.id, team?.id || null, who, host);
    res.json({ token });
  });

  app.get('/api/export', async (req, res, next) => {
    const t = bearer(req);
    const s = t ? sessions.get(t.session) : req.local ? sessions.get(String(req.query.id)) : null;
    if (!s) return res.status(403).json({ error: 'Join the auction first' });
    try {
      // Only the host's copy carries PINs, other teams' XIs before the ranking, and an unrevealed ranking.
      const hidden = s.verdict?.status === 'done' && s.verdict.revealed < s.verdict.ranking.length;
      const copy = req.local || t?.host ? s : { ...s, hostPin: '', teams: s.teams.map((x) => ({ ...x, pin: '' })), ...(hidden ? { verdict: undefined } : {}), ...(s.verdict ? {} : { xi: undefined }) };
      const file = await exportSession(copy);
      res.attachment(`${s.name.replace(/[^\w -]+/g, '').trim() || 'auction'}-${s.code}.xlsx`).send(file);
    } catch (e) { next(e); }
  });

  app.get('/api/template', async (_req, res, next) => {
    try {
      const { default: ExcelJS } = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Players');
      ws.columns = PLAYER_HEADERS.map((header) => ({ header, width: 18 }));
      ws.addRow(['Example Player', 'BAT', 'No', 'Yes', 100, 'Batters 1', 'CSK', '']);
      res.attachment('players-template.xlsx').send(Buffer.from(await wb.xlsx.writeBuffer()));
    } catch (e) { next(e); }
  });

  app.post('/api/players/import', xlsxBody, async (req, res, next) => {
    const t = bearer(req);
    if (!t?.host) return res.status(403).json({ error: 'Host only' });
    try {
      const rows = await readPlayers(req.body);
      const s = sessions.get(t.session);
      const draft = structuredClone(s); // all rows or none
      const yes = (v, fallback) => (v === '' ? fallback : /^(y|yes|true|1)$/i.test(v));
      let added = 0;
      let updated = 0;
      rows.forEach((r, i) => {
        try {
          const old = draft.players.find((p) => p.name.toLowerCase() === r.name.toLowerCase());
          let set = draft.sets.find((x) => x.name.toLowerCase() === r.set.toLowerCase());
          if (r.set && !set) draft.sets.push(set = { id: randomUUID().slice(0, 6), name: r.set.slice(0, 40) });
          E.savePlayer(draft, {
            id: old?.id, name: r.name,
            role: r.role || old?.role || 'BAT',
            base: r.base || old?.base || 30,
            set: set?.id || old?.set || draft.sets[0].id,
            team: r.team || old?.team || '',
            img: r.img || old?.img || '',
            overseas: yes(r.overseas, old?.overseas || false),
            capped: yes(r.capped, old?.capped ?? true),
          });
          old ? updated++ : added++;
        } catch (e) {
          throw new E.RuleError(`Row ${i + 2} (${r.name}): ${e.message}`);
        }
      });
      commit(Object.assign(s, draft));
      res.json({ added, updated });
    } catch (e) { next(e); }
  });

  app.use((err, _req, res, _next) => {
    if (!(err instanceof E.RuleError)) console.error(err);
    res.status(err instanceof E.RuleError ? 400 : err.status || 500)
      .json({ error: err instanceof E.RuleError ? err.message : 'Something went wrong' });
  });

  // ---------- realtime ----------
  function view(s, auth) {
    const { players, chat, log, hostPin, teams, queue, xi, verdict, ...rest } = s; // chat: only in old saves
    return {
      ...rest,
      // Teams see only their own XI until the ranking starts; the host sees all (to help a friend).
      xi: Object.fromEntries(teams.map((t) => {
        const x = xi?.[t.id];
        const open = auth.host || auth.teamId === t.id || verdict;
        return [t.id, open ? { ids: [], captain: null, locked: false, ...x } : { locked: !!x?.locked }];
      })),
      verdict: verdictView(verdict, auth),
      me: { teamId: auth.teamId, host: auth.host, name: auth.name },
      hostPin: auth.host ? hostPin : undefined,
      teams: teams.map(({ pin, ...t }) => ({
        ...t, pin: auth.host ? pin : undefined, spent: E.spent(s, t.id), left: E.remaining(s, t.id),
        online: online(s.id, t.id),
      })),
      queueLeft: queue.length,
      currentSet: s.players.find((p) => p.id === s.current?.playerId)?.set || s.sets[s.setIndex]?.id,
      nextBid: E.nextBid(s),
      blocked: s.current && auth.teamId && s.teams.some((t) => t.id === auth.teamId)
        ? E.blockReason(s, auth.teamId, s.players.find((p) => p.id === s.current.playerId), E.nextBid(s)) : null,
      log: log.slice(-60),
      now: Date.now(),
    };
  }
  function freeze(s) {
    if (s.phase !== 'finished') throw new E.RuleError('Finish the auction first');
    if (['running', 'awaiting'].includes(s.verdict?.status)) throw new E.RuleError('The ranking is already in progress');
    if (s.teams.filter((t) => E.squadOf(s, t.id).length).length < 2) throw new E.RuleError('At least two teams need players');
    return XI.lineups(s).filter((t) => t.xi.length);
  }

  // Ranks are sent only once revealed, so nobody can peek at the winner before the host shows it.
  function verdictView(v, auth) {
    if (!v) return null;
    const { teams, reports, ranking = [], error, headline, prompt, ...rest } = v;
    const n = ranking.length;
    const revealed = rest.revealed || 0;
    return {
      ...rest, total: n, prompt: auth.host ? prompt : undefined,
      error: error && (auth.host ? error : 'The ranking failed. The host can try again.'),
      headline: n && revealed >= n ? headline : undefined,
      ranking: ranking.filter((r) => r.rank > n - revealed).map((r) => ({
        ...r, lineup: teams.find((t) => t.teamId === r.teamId), report: reports.find((x) => x.teamId === r.teamId),
      })),
    };
  }

  // Runs outside any action: the result is written to the live session when OpenAI answers.
  async function runJudge(s) {
    const runId = s.verdict.startedAt;
    const current = () => s.verdict?.status === 'running' && s.verdict.startedAt === runId;
    try {
      const out = await judge(s.verdict.teams, {
        onProgress: (done, total) => { if (current()) { s.verdict.progress = { done, total }; commit(s); } },
      });
      if (!current()) return;
      Object.assign(s.verdict, { status: 'done', finishedAt: Date.now(), revealed: 0, ...out });
      E.note(s, 'phase', 'The AI ranking is ready to reveal');
    } catch (e) {
      if (!current()) return;
      console.error('Ranking failed:', e.message);
      // OpenAI can echo part of a wrong key in its message: never pass that on.
      Object.assign(s.verdict, { status: 'error', error: String(e.message).replace(/sk-[\w*-]+/g, 'sk-…').slice(0, 300) });
    }
    commit(s);
  }

  const socketsOf = (id) => [...(io.sockets.adapter.rooms.get(id) || [])].map((x) => io.sockets.sockets.get(x)).filter(Boolean);
  const online = (id, teamId) => socketsOf(id).filter((x) => x.data.teamId === teamId).map((x) => x.data.name);

  function send(socket, s) {
    socket.emit('state', view(s, socket.data));
    if (socket.data.rev !== s.playersRev) {
      socket.data.rev = s.playersRev;
      socket.emit('players', s.players);
    }
  }
  const broadcast = (s) => socketsOf(s.id).forEach((x) => send(x, s));

  function commit(s) {
    store.save(s);
    if (s.log.at(-1) && ['sold', 'unsold', 'phase', 'host', 'retention'].includes(s.log.at(-1).type)) store.backup(s);
    broadcast(s);
  }

  // Each action: [who may run it, what it does]
  const host = (fn) => ['host', fn];
  const mine = (fn) => ['team', fn];
  const actions = {
    'team.add': host((s, a) => E.addTeam(s, a)),
    'team.update': host((s, a) => E.updateTeam(s, a.id, a)),
    'team.remove': host((s, a) => { E.removeTeam(s, a.id); store.dropTeamTokens(s.id, a.id); }),
    'settings.save': host((s, a) => E.updateSettings(s, a)),
    'session.rename': host((s, a) => { s.name = String(a.name || '').trim().slice(0, 60) || s.name; }),
    'player.save': host((s, a) => E.savePlayer(s, a)),
    'player.delete': host((s, a) => E.deletePlayer(s, a.id)),
    'player.bulk': host((s, a) => E.bulkPlayers(s, a)),
    'sets.save': host((s, a) => E.saveSets(s, a.sets)),
    'retention.open': host((s) => E.openRetention(s)),
    'pool.select': host((s, a) => E.selectPool(s, a.ids)),
    'retention.set': mine((s, a, teamId) => {
      if (s.teams.find((t) => t.id === teamId)?.locked) throw new E.RuleError('Unlock first to change');
      E.setRetentions(s, teamId, a.ids);
    }),
    'retention.lock': mine((s, a, teamId) => E.lockRetention(s, teamId, a.locked)),
    start: host((s) => { E.startAuction(s); if (s.phase === 'live') E.nextPlayer(s); }),
    next: host((s) => E.nextPlayer(s)),
    set: host((s, a) => E.chooseSet(s, a.id)),
    pause: host((s) => E.pause(s)),
    resume: host((s) => { E.resume(s); if (!s.current && s.settings.autoNext) E.nextPlayer(s); }),
    hammer: host((s) => E.hammer(s)),
    skip: host((s) => E.skip(s)),
    undo: host((s) => E.undoLast(s)),
    bringBack: host((s, a) => E.bringBack(s, a.playerId)),
    cancel: host((s, a) => { XI.resetAfterSquadChange(s); E.cancelResult(s, a.playerId); }),
    accel: host((s, a) => { E.startAccelerated(s, a); E.nextPlayer(s); }),
    finish: host((s) => E.finish(s)),
    reopen: host((s) => { XI.resetAfterSquadChange(s); E.reopen(s); }),
    'xi.save': mine((s, a, teamId) => XI.saveXI(s, teamId, a)),
    'xi.lock': mine((s, a, teamId) => {
      if (a.locked && a.ids) XI.saveXI(s, teamId, a);
      XI.lockXI(s, teamId, a.locked);
    }),
    // Automatic: the server calls the OpenAI API (needs credits).
    'judge.start': host((s) => {
      const teams = freeze(s);
      s.verdict = { status: 'running', method: 'api', startedAt: Date.now(), progress: { done: 0, total: teams.length }, teams };
      E.note(s, 'phase', 'The AI is ranking the teams');
    }),
    // Free: the host copies a prompt into ChatGPT and pastes the answer back.
    'judge.chat': host((s) => {
      const teams = freeze(s);
      s.verdict = { status: 'awaiting', method: 'chatgpt', startedAt: Date.now(), teams, prompt: chatPrompt(teams) };
      E.note(s, 'phase', 'XIs are final. The host is asking ChatGPT to rank the teams');
    }),
    'judge.paste': host((s, a) => {
      const v = s.verdict;
      if (v?.status !== 'awaiting') throw new E.RuleError('Start "Rank with ChatGPT" first');
      let out;
      try { out = parseChat(v.teams, String(a.text || '').slice(0, 60000)); } catch (e) { throw new E.RuleError(e.message); }
      Object.assign(v, { status: 'done', finishedAt: Date.now(), revealed: 0, ...out });
      E.note(s, 'phase', 'The ranking is ready to reveal');
    }),
    // Back to picking XIs, while no ranking has been produced.
    'judge.cancel': host((s) => {
      if (!['awaiting', 'error'].includes(s.verdict?.status)) throw new E.RuleError('Nothing to cancel');
      delete s.verdict;
      E.note(s, 'host', 'Ranking cancelled. Teams can change their XIs again');
    }),
    'judge.reveal': host((s, a) => {
      const v = s.verdict;
      if (v?.status !== 'done') throw new E.RuleError('The ranking is not ready');
      v.revealed = a.all ? v.ranking.length : Math.min(v.ranking.length, (v.revealed || 0) + 1);
    }),
    bid: mine((s, a, teamId) => E.placeBid(s, teamId, a.amount)),
    'rtm.use': mine((s, _a, teamId) => E.rtmUse(s, teamId)),
    'rtm.raise': mine((s, a, teamId) => E.finalBid(s, teamId, a.amount)),
    'rtm.match': mine((s, _a, teamId) => E.rtmMatch(s, teamId)),
    'rtm.pass': mine((s, _a, teamId) => {
      if (s.current?.rtm !== teamId || s.paused) throw new E.RuleError('No RTM decision is waiting for you');
      E.rtmDecline(s);
    }),
  };

  io.use((socket, next) => {
    const t = store.token(socket.handshake.auth?.token);
    if (!t || !sessions.has(t.session)) return next(new Error('unauthorized'));
    socket.data = { sid: t.session, teamId: t.team, name: t.name, host: !!t.host, rev: 0 };
    next();
  });

  io.on('connection', (socket) => {
    const { sid } = socket.data;
    socket.join(sid);
    broadcast(sessions.get(sid));
    socket.on('disconnect', () => { const s = sessions.get(sid); if (s) broadcast(s); });

    socket.on('act', (type, args, ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      const s = sessions.get(sid);
      const action = Object.hasOwn(actions, type) && actions[type];
      if (!s || !action) return done({ error: 'Unknown action' });
      const [who, fn] = action;
      const a = args && typeof args === 'object' ? args : {};
      // The host may act for any team during retention or XI picking (for a friend who is away).
      const teamId = socket.data.host && /^(retention|xi)\./.test(type) && a.teamId ? a.teamId : socket.data.teamId;
      if (who === 'host' && !socket.data.host) return done({ error: 'Host only' });
      if (who === 'team' && !s.teams.some((t) => t.id === teamId)) return done({ error: 'You are not in a team' });
      const draft = structuredClone(s); // a failed action must not leave half a change behind
      try {
        fn(draft, a, teamId);
      } catch (e) {
        if (!(e instanceof E.RuleError)) console.error(e);
        return done({ error: e instanceof E.RuleError ? e.message : 'Something went wrong' });
      }
      commit(Object.assign(s, draft));
      done({ ok: true });
      if (type === 'judge.start') runJudge(s);
    });

  });

  const clock = setInterval(() => {
    for (const s of sessions.values()) {
      try {
        if (E.tick(s)) commit(s);
      } catch (e) {
        console.error(e);
        E.pause(s);
        commit(s);
      }
    }
  }, 200);

  const ready = new Promise((ok, bad) => {
    http.once('error', bad);
    http.listen(port, () => { port = http.address().port; ok(port); });
  });

  return {
    ready,
    setShareUrl: (u) => { shareUrl = u; },
    close: () => new Promise((ok) => { clearInterval(clock); io.close(() => { store.close(); ok(); }); }),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const server = startServer({ port });
  server.ready.then(() => {
    console.log(`\n  IPL Weekend Auction is running.\n  Open on this laptop:  http://localhost:${port}\n`);
    // Cloudflare quick tunnel (--share), ngrok (--ngrok, needs a free account) or localhost.run (--backup, slow).
    const TUNNELS = {
      '--share': ['Cloudflare', 'cloudflared', ['tunnel', '--url', `http://localhost:${port}`], /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/],
      '--ngrok': ['ngrok', 'ngrok', ['http', String(port), '--log', 'stdout', '--log-format', 'logfmt'], /url=(https:\/\/[^\s"]+)/],
      '--backup': ['localhost.run', 'ssh', ['-o', 'StrictHostKeyChecking=accept-new', '-o', 'ServerAliveInterval=30', '-o', 'ExitOnForwardFailure=yes',
        '-R', `80:localhost:${port}`, 'nokey@localhost.run'], /https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.lhr\.life/],
    };
    const flag = Object.keys(TUNNELS).find((f) => process.argv.includes(f));
    if (!flag) return;
    const [label, cmd, args, pattern] = TUNNELS[flag];
    console.log(`  Creating a public link for your friends (${label})...`);
    const tunnel = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let current = '';
    const watch = (chunk) => {
      const m = String(chunk).match(pattern);
      const url = m?.[1] || m?.[0];
      if (!url || url === current) return;
      if (current) console.log('  The public link changed. Send the new one.');
      current = url;
      server.setShareUrl(url);
      console.log(`\n  Send this link to your friends:  ${url}\n  Keep this window open while you play.\n`);
    };
    tunnel.stdout.on('data', watch);
    tunnel.stderr.on('data', watch);
    tunnel.on('error', () => console.log(`  Could not start ${cmd}. Is it installed and on PATH?`));
    tunnel.on('exit', () => console.log('  The public link has closed. Restart to get a new one.'));
    for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { tunnel.kill(); process.exit(0); });
  }).catch((e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Is the app already running?` : e);
    process.exit(1);
  });
}
