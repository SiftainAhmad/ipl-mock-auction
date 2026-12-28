import express from 'express';
import helmet from 'helmet';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { networkInterfaces } from 'node:os';
import * as E from './engine.js';
import { openStore } from './store.js';
import { exportSession, importSession, readPlayers, PLAYER_HEADERS } from './excel.js';
import { FRANCHISES, PRESETS, defaultPlayers, logoUrl } from './seed.js';

// How many players each ready-made list holds, for the Create screen.
const presetSizes = Object.entries(PRESETS).map(([id, { name, sets }]) => ({
  id,
  name,
  sets,
  players: defaultPlayers().filter((p) => !sets || sets.includes(p.set)).length,
}));
import * as XI from './xi.js';
import * as T from './trades.js';
import { AIS, chatPrompt, parseAnswer, rank, RUBRIC, PENALTY_UNLOCKED, SCALE } from './judge.js';
import { root, loadConfig, loadDotEnv } from './config.js';
import { sameSecret, issueAdminToken, verifyAdminToken, rateLimiter } from './auth.js';
import { visitRow, deviceOf, optedOut, toCsv } from './analytics.js';

// Options override the environment, which lets tests start isolated servers.
export function startServer(options = {}) {
  const cfg = { ...loadConfig(), ...options };
  let { port } = cfg;
  const store = openStore(cfg.dataDir);
  const sessions = new Map();
  for (const s of store.all()) {
    E.recover(s);
    E.upgrade(s);
    XI.upgrade(s);
    sessions.set(s.id, s);
    store.save(s, { touch: false }); // a restart is not activity, or idle auctions would never expire
  }
  let shareUrl = '';
  let tunnelKind = 'cloudflare'; // which header carries the visitor's address, see clientIp

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', cfg.trustProxy);
  const http = createServer(app);
  // Short heartbeats: a phone that went to sleep is noticed in seconds, not the default ~45 s,
  // so its team shows as away and its next tap goes through a fresh connection.
  const io = new Server(http, { maxHttpBufferSize: 4e5, pingInterval: 5000, pingTimeout: 4000 });

  // "Local" = the laptop running the app. Tunnel traffic also arrives from 127.0.0.1,
  // so it is told apart by the Host header and the forwarding headers.
  const loopback = (address) => /^(::1|127\.|::ffff:127\.)/.test(address || '');
  const isLocal = (address, headers) =>
    loopback(address) &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(headers.host || '') &&
    !headers['cf-connecting-ip'] &&
    !headers['x-forwarded-for'];
  // The visitor's real IP, used for rate limits. Behind Caddy (TRUST_PROXY set) Express reads it
  // from X-Forwarded-For. A Cloudflare quick tunnel runs on this laptop, so its header is only
  // believed on loopback connections.
  const clientIp = (req) => {
    const direct = req.socket.remoteAddress;
    if (cfg.trustProxy) return req.ip;
    if (!loopback(direct)) return direct;
    // ngrok and localhost.run add the visitor's address at the end of X-Forwarded-For.
    // Anything before that, and any Cloudflare header, could have been typed in by the visitor.
    if (tunnelKind === 'forwarded') return req.get('x-forwarded-for')?.split(',').at(-1).trim() || direct;
    return req.get('cf-connecting-ip') || direct;
  };

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"], // team colours are set as inline styles
          imgSrc: ["'self'", 'data:', 'https:'], // player photos and logos from image hosts
          connectSrc: ["'self'"], // the API and the live socket
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: cfg.production ? [] : null,
        },
      },
      strictTransportSecurity: cfg.production, // HTTPS only; Caddy serves it on the server
      crossOriginEmbedderPolicy: false, // photos come from other sites
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.use((req, res, next) => {
    // The public pages may be indexed; the API, the live socket and the health check never are. Auction rooms live
    // behind a #hash, which search engines do not treat as a separate page.
    if (/^\/(api|socket\.io)\/|^\/healthz$/.test(req.path)) res.set('X-Robots-Tag', 'noindex, nofollow');
    req.local = isLocal(req.socket.remoteAddress, req.headers);
    req.admin = (cfg.localAdmin && req.local) || verifyAdminToken(cfg.adminKey, req.get('x-admin-token'));
    next();
  });

  // Liveness check for Docker, Caddy and the uptime monitor. It proves the database answers.
  app.get('/healthz', (_req, res) => {
    try {
      store.ping();
      res.set('Cache-Control', 'no-store').json({ status: 'ok', uptime: Math.round(process.uptime()) });
    } catch {
      res.status(503).json({ status: 'error' });
    }
  });

  app.use(express.static(join(root, 'public')));
  app.get('/vendor/htm.js', (_req, res) => res.sendFile(join(root, 'node_modules/htm/preact/standalone.module.js')));

  const joinedCount = (s) => {
    const ids = new Set(store.joinedTeams(s.id));
    return s.teams.filter((t) => ids.has(t.id)).length;
  };
  const summary = (s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    phase: s.phase,
    paused: s.paused,
    updatedAt: s.updatedAt,
    teams: s.teams.map((t) => ({ id: t.id, name: t.name, short: t.short, color: t.color, franchise: t.franchise })),
    sold: s.players.filter((p) => p.status === 'sold').length,
    // How many teams somebody has joined: a count only, so the home page can tell a room in use from an empty one.
    joined: joinedCount(s),
  });
  const byCode = (code) => [...sessions.values()].find((s) => s.code === String(code || '').toUpperCase());
  const bearer = (req) => {
    // Header only: a token in a URL ends up in browser history and server logs.
    const t = store.token(req.get('x-token'));
    return t && sessions.get(t.session) ? t : null;
  };
  const adminOnly = (req, res, next) => (req.admin ? next() : res.status(403).json({ error: 'Admin only' }));
  // Browsers cannot send this content type cross-site without a preflight, which we never approve.
  const xlsxBody = express.raw({ type: 'application/octet-stream', limit: '8mb' });
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/meta', (req, res) =>
    res.json({
      local: req.local,
      admin: req.admin,
      adminLogin: !!cfg.adminKey,
      franchises: FRANCHISES.map(({ code, name, color, folder }) => ({ code, name, color, logo: logoUrl(folder) })),
      presets: presetSizes,
      // The address to invite friends with: the tunnel on the laptop, the domain on a server.
      shareUrl: cfg.publicUrl || (req.local ? shareUrl : ''),
      lan: req.local
        ? Object.values(networkInterfaces())
            .flat()
            .filter((n) => n && n.family === 'IPv4' && !n.internal)
            .map((n) => `http://${n.address}:${port}`)
        : [],
    }),
  );

  // Swaps ADMIN_KEY for a signed 30-day token, so the key itself is never stored in the browser.
  const adminTries = rateLimiter({ limit: 5, windowMs: 15 * 60000 });
  app.post('/api/admin/login', (req, res) => {
    const ip = clientIp(req);
    if (!cfg.adminKey) return res.status(404).json({ error: 'Admin login is not set up' });
    if (adminTries.blocked(ip)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    if (!sameSecret(req.body?.key, cfg.adminKey)) {
      adminTries.hit(ip);
      console.warn(`admin login failed from ${ip}`);
      return res.status(401).json({ error: 'Wrong admin key' });
    }
    res.json({ token: issueAdminToken(cfg.adminKey) });
  });

  // Public: the rules page reads the rubric from here, so it always matches what the judge uses.
  app.get('/api/ranking-rules', (_req, res) =>
    res.json({
      rubric: RUBRIC,
      penaltyUnlocked: PENALTY_UNLOCKED,
      ais: AIS,
      scale: SCALE,
      xiSize: XI.XI_SIZE,
      overseasMax: XI.XI_OVERSEAS_MAX,
    }),
  );

  app.get('/api/sessions', adminOnly, (_req, res) =>
    res.json([...sessions.values()].sort((a, b) => b.updatedAt - a.updatedAt).map(summary)),
  );
  app.get('/api/room/:code', (req, res) => {
    const s = byCode(req.params.code);
    if (!s) return res.status(404).json({ error: 'No auction with that room code' });
    // A device signed in to this room also learns its own role, for the home page's room list.
    const t = bearer(req);
    const you = t?.session === s.id ? { team: t.team, host: !!t.host } : undefined;
    res.json({ ...summary(s), you });
  });

  // Anyone with the link may start an auction and becomes its host. Listing, importing and
  // deleting are for the admin, and the limits stop strangers from filling the disk.
  const creations = rateLimiter({ limit: 5, windowMs: 3600000 });
  app.post('/api/sessions', (req, res) => {
    if (!req.is('application/json')) return res.status(415).end();
    if (!req.admin) {
      const ip = clientIp(req);
      if (creations.blocked(ip) || sessions.size >= cfg.maxSessions)
        return res.status(429).json({ error: 'Too many new auctions. Try again later.' });
      creations.hit(ip);
    }
    const s = E.createSession(req.body);
    sessions.set(s.id, s);
    store.save(s);
    if (tracked(req)) store.event({ type: 'auction', name: 'created', session: s.id, device: deviceHeader(req) });
    res.json({ code: s.code, hostPin: s.hostPin });
  });
  const removeSession = (s) => {
    store.backup(s); // keep a last copy on disk
    store.remove(s.id);
    sessions.delete(s.id);
    io.to(s.id).emit('gone');
  };
  app.delete('/api/sessions/:id', adminOnly, (req, res) => {
    const s = sessions.get(req.params.id);
    if (s) removeSession(s);
    res.json({ ok: true });
  });
  app.post('/api/import', adminOnly, xlsxBody, async (req, res, next) => {
    try {
      const s = await importSession(req.body, [...sessions.values()]);
      E.recover(s);
      E.upgrade(s);
      XI.upgrade(s);
      sessions.set(s.id, s);
      store.save(s);
      res.json({ code: s.code });
    } catch (e) {
      next(e);
    }
  });

  // ---------- usage analytics (see analytics.js) ----------
  const tracked = (req) => !optedOut(req.headers);
  const deviceHeader = (req) => deviceOf(req.get('x-device'));
  const visits = rateLimiter({ limit: 60, windowMs: 60000 });
  app.post('/api/t', (req, res) => {
    const ip = clientIp(req);
    if (tracked(req) && !visits.blocked(ip)) {
      visits.hit(ip);
      store.event(visitRow(req.body, { ip, ua: req.get('user-agent') }));
    }
    res.status(204).end();
  });
  app.get('/api/admin/events.csv', adminOnly, (req, res) => {
    const since = Number(req.query.since) || 0;
    res
      .set('Cache-Control', 'no-store')
      .type('text/csv')
      .attachment('auction-room-usage.csv')
      .send(toCsv(store.events(since)));
  });

  // ---------- joining ----------
  const pinFails = rateLimiter({ limit: 8, windowMs: 60000 });
  app.post('/api/join', (req, res) => {
    const ip = clientIp(req);
    if (pinFails.blocked(ip)) return res.status(429).json({ error: 'Too many wrong PINs. Wait a minute.' });
    const { code, teamId, pin, name, hostPin, role } = req.body || {};
    const s = byCode(code);
    if (!s) return res.status(404).json({ error: 'No auction with that room code' });
    const wrong = () => {
      pinFails.hit(ip);
      res.status(401).json({ error: 'Wrong PIN' });
    };
    let team = null;
    let host = false;
    if (role === 'screen') {
      // read-only: needs nothing but the room code
    } else {
      if (req.admin) host = true;
      else if (hostPin) {
        if (!sameSecret(hostPin, s.hostPin)) return wrong();
        host = true;
      }
      if (teamId) {
        team = s.teams.find((t) => t.id === teamId);
        if (!team) return res.status(404).json({ error: 'Team not found' });
        if (!host && !sameSecret(pin, team.pin)) return wrong(); // the host sees every team PIN anyway
      }
      if (!team && !host) return res.status(400).json({ error: 'Pick a team' });
    }
    const token = randomUUID();
    const who = String(name || (host ? 'Host' : 'Guest'))
      .trim()
      .slice(0, 24);
    store.addToken(token, s.id, team?.id || null, who, host);
    if (tracked(req))
      store.event({ type: 'join', name: role === 'screen' ? 'screen' : host ? 'host' : 'team', session: s.id, device: deviceHeader(req) });
    res.json({ token });
  });

  app.get('/api/export', async (req, res, next) => {
    const t = bearer(req);
    const s = t ? sessions.get(t.session) : req.admin ? sessions.get(String(req.query.id)) : null;
    if (!s) return res.status(403).json({ error: 'Join the auction first' });
    try {
      // Only the host's copy carries PINs and an unpublished ranking. Nobody's copy, the host's
      // included, carries another team's Playing 12 before they are revealed, or their accelerated picks.
      const hidden = s.verdict && s.verdict.status !== 'done';
      const own = t?.team;
      const mineOnly = (map) => (map?.[own] ? { [own]: map[own] } : {});
      const secrets = t
        ? {
            ...(XI.revealed(s) ? {} : { xi: mineOnly(s.xi) }),
            ...(s.accel ? { accel: { ...s.accel, picks: mineOnly(s.accel.picks) } } : {}),
          }
        : {};
      const copy =
        req.admin && !t
          ? s
          : t.host
            ? { ...s, ...secrets }
            : {
                ...s,
                hostPin: '',
                teams: s.teams.map((x) => ({ ...x, pin: '' })),
                trades: T.visibleTrades(s, { teamId: t?.teamId ?? t?.team }),
                ...(hidden ? { verdict: undefined } : {}),
                ...secrets,
              };
      const file = await exportSession(copy);
      res.attachment(`${s.name.replace(/[^\w -]+/g, '').trim() || 'auction'}-${s.code}.xlsx`).send(file);
    } catch (e) {
      next(e);
    }
  });

  app.get('/api/template', async (_req, res, next) => {
    try {
      const { default: ExcelJS } = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Players');
      ws.columns = PLAYER_HEADERS.map((header) => ({ header, width: 18 }));
      ws.addRow(['Example Player', 'BAT', 'No', 'Yes', 100, 'Batters 1', 'CSK', '']);
      res.attachment('players-template.xlsx').send(Buffer.from(await wb.xlsx.writeBuffer()));
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/players/import', xlsxBody, async (req, res, next) => {
    const t = bearer(req);
    if (!t?.host) return res.status(403).json({ error: 'Host only' });
    try {
      const s = sessions.get(t.session);
      if (!['lobby', 'retention'].includes(s.phase)) throw new E.RuleError('Players and sets are locked once the auction starts');
      const rows = await readPlayers(req.body);
      const draft = structuredClone(s); // all rows or none
      const yes = (v, fallback) => (v === '' ? fallback : /^(y|yes|true|1)$/i.test(v));
      let added = 0;
      let updated = 0;
      rows.forEach((r, i) => {
        try {
          const old = draft.players.find((p) => p.name.toLowerCase() === r.name.toLowerCase());
          let set = draft.sets.find((x) => x.name.toLowerCase() === r.set.toLowerCase());
          if (r.set && !set) draft.sets.push((set = { id: randomUUID().slice(0, 6), name: r.set.slice(0, 40) }));
          E.savePlayer(draft, {
            id: old?.id,
            name: r.name,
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
      commit(apply(s, draft));
      res.json({ added, updated });
    } catch (e) {
      next(e);
    }
  });

  app.use((err, _req, res, _next) => {
    if (!(err instanceof E.RuleError)) console.error(err);
    res
      .status(err instanceof E.RuleError ? 400 : err.status || 500)
      .json({ error: err instanceof E.RuleError ? err.message : 'Something went wrong' });
  });

  // ---------- realtime ----------
  // Each team's accelerated-round ticks are private. Everyone sees who has picked; the host also
  // sees how many players the round would bring back.
  function accelView(accel, auth) {
    if (!accel) return null;
    const picks = accel.picks || {};
    return {
      round: accel.round,
      picked: Object.keys(picks),
      mine: picks[auth.teamId] || null,
      total: auth.host ? new Set(Object.values(picks).flat()).size : undefined,
    };
  }

  // A team's own RTM chances, so it can see them coming: the player on the block at the current
  // price, and the players still to come at their base price. Nobody else sees another team's.
  function rtmView(s, auth) {
    const t = s.teams.find((x) => x.id === auth.teamId);
    if (!t?.franchise || !s.settings.rtmEnabled || !['live', 'accel_select'].includes(s.phase)) return {};
    const c = s.current;
    const ahead = (p) =>
      p.id === c?.playerId || ['pool', 'unsold', 'skipped'].includes(p.status) || (p.status === 'withdrawn' && p.reserve);
    return Object.fromEntries(
      s.players
        .filter((p) => p.team === t.franchise && ahead(p))
        .map((p) => [p.id, E.rtmCheck(s, t.id, p, p.id === c?.playerId && c.bidder ? c.bid : p.base)]),
    );
  }

  function view(s, auth) {
    const { players, chat, log, hostPin, teams, queue, xi, verdict, accel, trades: _trades, ...rest } = s; // chat: only in old saves
    return {
      ...rest,
      // Each team sees only its own Playing 12 until every team has locked or the ranking starts.
      // The host is treated like any team: no early look at anyone else's side.
      xiRevealed: XI.revealed(s),
      xi: Object.fromEntries(
        teams.map((t) => {
          const x = xi?.[t.id];
          const open = auth.teamId === t.id || XI.revealed(s);
          return [t.id, open ? { ids: [], captain: null, locked: false, ...x } : { locked: !!x?.locked }];
        }),
      ),
      verdict: verdictView(verdict, auth),
      accel: accelView(accel, auth),
      trades: T.visibleTrades(s, auth),
      me: { teamId: auth.teamId, host: auth.host, name: auth.name },
      hostHere: presence(socketsOf(s.id).filter((x) => x.data.host)).status,
      hostPin: auth.host ? hostPin : undefined,
      teams: teams.map(({ pin, ...t }) => ({
        ...t,
        pin: auth.host ? pin : undefined,
        spent: E.spent(s, t.id),
        left: E.remaining(s, t.id),
        online: online(s.id, t.id),
        ...presence(socketsOf(s.id).filter((x) => x.data.teamId === t.id)),
        tradesUsed: T.tradesUsed(s, t.id),
      })),
      queueLeft: queue.length,
      currentSet: s.players.find((p) => p.id === s.current?.playerId)?.set || s.sets[s.setIndex]?.id,
      nextBid: E.nextBid(s),
      blocked:
        s.current && auth.teamId && s.teams.some((t) => t.id === auth.teamId)
          ? E.blockReason(
              s,
              auth.teamId,
              s.players.find((p) => p.id === s.current.playerId),
              E.nextBid(s),
            )
          : null,
      rtm: rtmView(s, auth),
      log: log.slice(-60),
      now: Date.now(),
    };
  }
  function freeze(s) {
    if (s.phase !== 'finished') throw new E.RuleError('Finish the auction first');
    if (s.verdict?.status === 'awaiting') throw new E.RuleError('The ranking is already in progress');
    if (s.teams.filter((t) => E.squadOf(s, t.id).length).length < 2) throw new E.RuleError('At least two teams need players');
    return XI.lineups(s).filter((t) => t.xi.length);
  }

  // The result is sent only once published, to everyone at the same moment. Before that the host sees
  // which AIs have answered, but not the scores: the host usually has a team too.
  function verdictView(v, auth) {
    if (!v) return null;
    const { teams, answers = {}, ranking = [], headlines, headline, prompt, status, startedAt, finishedAt } = v;
    if (status !== 'done')
      return auth.host
        ? { status, startedAt, prompt, answered: Object.fromEntries(Object.keys(answers).map((k) => [k, answers[k].at])) }
        : { status, startedAt };
    return {
      status,
      startedAt,
      finishedAt,
      headlines: headlines || (headline ? [{ ai: 'chatgpt', text: headline }] : []),
      ranking: ranking.map((r) => ({ ...r, lineup: teams.find((t) => t.teamId === r.teamId) })),
    };
  }

  const socketsOf = (id) => [...(io.sockets.adapter.rooms.get(id) || [])].map((x) => io.sockets.sockets.get(x)).filter(Boolean);
  const online = (id, teamId) =>
    socketsOf(id)
      .filter((x) => x.data.teamId === teamId)
      .map((x) => x.data.name);
  // Live: a device has the page on screen. Away: connected, but every device has it in the
  // background or the screen off. Offline: nothing connected. `people` is one entry per name.
  function presence(sockets) {
    const people = new Map();
    for (const x of sockets) people.set(x.data.name, (people.get(x.data.name) ?? true) && !!x.data.away);
    return {
      status: !sockets.length ? 'offline' : sockets.some((x) => !x.data.away) ? 'live' : 'away',
      people: [...people].map(([name, away]) => ({ name, away })),
    };
  }

  // Visibility changes come in bursts (switching apps), so a room's update waits a moment and goes once.
  const soon = new Map();
  const broadcastSoon = (sid) => {
    if (soon.has(sid)) return;
    soon.set(
      sid,
      setTimeout(() => {
        soon.delete(sid);
        const s = sessions.get(sid);
        if (s) broadcast(s);
      }, 300),
    );
  };

  // Drop alerts, for the host only and only if they turned them on: a team with no device left for
  // DROP_GRACE is reported offline, and back once it returns. A refresh or a short blip says nothing.
  const DROP_GRACE = cfg.dropGraceMs ?? 10_000; // tests shorten it
  const drops = new Map(); // `${sid}:${teamId}` -> { timer, told }
  const tellHost = (sid, text, kind) =>
    socketsOf(sid)
      .filter((x) => x.data.host)
      .forEach((x) => x.emit('alert', { text, kind }));
  const alertsOn = (s) => s?.settings.dropAlerts && ['live', 'accel_select'].includes(s.phase);
  function teamLeft(sid, teamId) {
    if (!teamId || socketsOf(sid).some((x) => x.data.teamId === teamId)) return;
    const key = `${sid}:${teamId}`;
    const d = drops.get(key) || {};
    clearTimeout(d.timer);
    d.timer = setTimeout(() => {
      d.timer = null;
      const s = sessions.get(sid);
      const t = s?.teams.find((x) => x.id === teamId);
      if (!t) return drops.delete(key);
      if (socketsOf(sid).some((x) => x.data.teamId === teamId)) return;
      if (alertsOn(s)) {
        d.told = true;
        tellHost(sid, `${t.short} went offline`, 'bad');
      }
    }, DROP_GRACE);
    drops.set(key, d);
  }
  function teamBack(sid, teamId) {
    const key = `${sid}:${teamId}`;
    const d = drops.get(key);
    if (!d) return;
    clearTimeout(d.timer);
    drops.delete(key);
    const s = sessions.get(sid);
    const t = s?.teams.find((x) => x.id === teamId);
    if (d.told && t && alertsOn(s)) tellHost(sid, `${t.short} is back`, 'good');
  }

  function send(socket, s) {
    socket.emit('state', view(s, socket.data));
    if (socket.data.rev !== s.playersRev) {
      socket.data.rev = s.playersRev;
      socket.emit('players', s.players);
    }
  }
  const broadcast = (s) => socketsOf(s.id).forEach((x) => send(x, s));

  // Makes the live auction identical to a finished draft. Object.assign alone would keep fields
  // the action deleted, such as a cancelled ranking.
  const apply = (s, draft) => {
    for (const key of Object.keys(s)) if (!(key in draft)) delete s[key];
    return Object.assign(s, draft);
  };

  function commit(s) {
    T.settleTrades(s);
    store.save(s);
    if (s.log.at(-1) && ['sold', 'unsold', 'phase', 'host', 'retention', 'trade'].includes(s.log.at(-1).type)) store.backup(s);
    broadcast(s);
  }

  // Each action: [who may run it, what it does]
  const host = (fn) => ['host', fn];
  const mine = (fn) => ['team', fn];
  const actions = {
    'team.add': host((s, a) => E.addTeam(s, a)),
    'team.update': host((s, a) => E.updateTeam(s, a.id, a)),
    'team.remove': host((s, a) => {
      E.removeTeam(s, a.id);
      store.dropTeamTokens(s.id, a.id);
    }),
    'settings.save': host((s, a) => E.updateSettings(s, a)),
    'session.rename': host((s, a) => {
      s.name =
        String(a.name || '')
          .trim()
          .slice(0, 60) || s.name;
    }),
    'player.save': host((s, a) => E.savePlayer(s, a)),
    'player.delete': host((s, a) => E.deletePlayer(s, a.id)),
    'player.bulk': host((s, a) => E.bulkPlayers(s, a)),
    'retention.open': host((s) => E.openRetention(s)),
    'pool.select': host((s, a) => E.selectPool(s, a.ids)),
    'pool.preset': host((s, a) => E.applyPreset(s, a.preset)),
    'retention.set': mine((s, a, teamId) => {
      if (s.teams.find((t) => t.id === teamId)?.locked) throw new E.RuleError('Unlock first to change');
      E.setRetentions(s, teamId, a.ids);
    }),
    'retention.lock': mine((s, a, teamId) => E.lockRetention(s, teamId, a.locked)),
    start: host((s) => {
      E.startAuction(s);
      if (s.phase === 'live') E.nextPlayer(s);
    }),
    next: host((s) => E.nextPlayer(s)),
    pause: host((s) => E.pause(s)),
    resume: host((s) => {
      E.resume(s);
      if (!s.current && s.settings.autoNext) E.nextPlayer(s);
    }),
    hammer: host((s) => E.hostHammer(s)),
    skip: host((s) => E.skip(s)),
    'reauction.current': host((s) => E.reauctionCurrent(s)),
    'reauction.previous': host((s) => E.reauctionPrevious(s)),
    'bid.undo': host((s) => E.undoBid(s)),
    'accel.pick': mine((s, a, teamId) => E.pickAccelerated(s, teamId, a.ids)),
    accel: host((s) => {
      E.startAccelerated(s);
      E.nextPlayer(s);
    }),
    // Finishing, or starting the accelerated rounds early, goes to a vote of every team that has joined.
    'vote.propose': host((s, a) => E.proposeVote(s, a.kind, store.joinedTeams(s.id))),
    'vote.cast': mine((s, a, teamId) => E.castVote(s, teamId, !!a.agree)),
    'vote.force': host((s) => E.forceVote(s)),
    'vote.cancel': host((s) => E.cancelVote(s)),
    reopen: host((s) => {
      XI.resetAfterSquadChange(s);
      E.reopen(s);
    }),
    'xi.save': mine((s, a, teamId) => XI.saveXI(s, teamId, a)),
    'xi.lock': mine((s, a, teamId) => {
      if (a.locked && a.ids) XI.saveXI(s, teamId, a);
      XI.lockXI(s, teamId, a.locked);
    }),
    // The host copies one prompt into each AI and pastes the answers back. After publishing, the same
    // action opens the answers again, to add or replace one.
    'judge.start': host((s) => {
      if (s.verdict?.status === 'done' && s.verdict.answers) {
        s.verdict.status = 'awaiting';
        return E.note(s, 'host', 'The ranking is hidden while the host changes the AI answers');
      }
      const teams = freeze(s);
      s.verdict = { status: 'awaiting', startedAt: Date.now(), teams, answers: {}, prompt: chatPrompt(teams) };
      E.note(s, 'phase', 'Every Playing 12 is final. The host is asking the AIs to rank the teams');
    }),
    'judge.paste': host((s, a) => {
      const v = s.verdict;
      if (v?.status !== 'awaiting') throw new E.RuleError('Start the ranking first');
      const ai = AIS.find((x) => x.id === a.ai);
      if (!ai) throw new E.RuleError('Choose which AI this answer is from');
      try {
        v.answers[ai.id] = { at: Date.now(), ...parseAnswer(v.teams, String(a.text || '').slice(0, 100000), ai.name) };
      } catch (e) {
        throw new E.RuleError(e.message);
      }
    }),
    'judge.remove': host((s, a) => {
      if (s.verdict?.status !== 'awaiting') throw new E.RuleError('Nothing to remove');
      if (AIS.some((x) => x.id === a.ai)) delete s.verdict.answers[a.ai];
    }),
    'judge.publish': host((s) => {
      const v = s.verdict;
      if (v?.status !== 'awaiting') throw new E.RuleError('Start the ranking first');
      const used = AIS.filter((x) => v.answers[x.id]);
      if (!used.length) throw new E.RuleError('Paste at least one answer first');
      Object.assign(v, {
        status: 'done',
        finishedAt: Date.now(),
        ranking: rank(v.teams, v.answers),
        headlines: used.map((x) => ({ ai: x.id, text: v.answers[x.id].verdict })).filter((x) => x.text),
      });
      E.note(s, 'phase', `The ranking is published, from ${used.map((x) => x.name).join(', ')}`);
    }),
    // Back to picking sides, while no ranking is published.
    'judge.cancel': host((s) => {
      if (s.verdict?.status !== 'awaiting') throw new E.RuleError('Nothing to cancel');
      delete s.verdict;
      E.note(s, 'host', 'Ranking cancelled. Teams can change their Playing 12 again');
    }),
    'trade.list': mine((s, a, teamId) => T.listPlayer(s, teamId, a)),
    'trade.offer': mine((s, a, teamId) => T.offerTrade(s, teamId, a)),
    'trade.answer': mine((s, a, teamId) => T.answerTrade(s, teamId, a)),
    'trade.withdraw': mine((s, a, teamId) => T.withdrawTrade(s, teamId, a)),
    'trade.approve': host((s, a) => T.approveTrade(s, a)),
    'trade.undo': host((s, a) => T.undoTrade(s, a)),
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
    // For usage analytics: who (anonymously) and since when, unless the browser asked not to be tracked.
    socket.data.device = optedOut(socket.handshake.headers) ? undefined : deviceOf(socket.handshake.auth?.device) || 'unknown';
    socket.data.role = t.host ? 'host' : t.team ? 'team' : 'screen';
    socket.data.since = Date.now();
    socket.data.away = socket.handshake.auth?.away === true;
    next();
  });

  io.on('connection', (socket) => {
    const { sid } = socket.data;
    socket.join(sid);
    if (socket.data.teamId) teamBack(sid, socket.data.teamId);
    broadcast(sessions.get(sid));
    const track = (e) => socket.data.device && store.event({ session: sid, device: socket.data.device, role: socket.data.role, ...e });
    socket.on('disconnect', () => {
      track({ type: 'presence', ms: Date.now() - socket.data.since });
      const s = sessions.get(sid);
      if (s) broadcast(s);
      teamLeft(sid, socket.data.teamId);
    });

    // The page tells us when it goes to the background or comes back, for the live / away status.
    socket.on('presence', (p) => {
      const away = p?.away === true;
      if (away === socket.data.away) return;
      socket.data.away = away;
      broadcastSoon(sid);
    });

    // A phone coming back to the page asks for the latest state. The answer also proves the
    // connection still works; the client reconnects if it doesn't arrive quickly.
    socket.on('sync', (ack) => {
      const s = sessions.get(sid);
      if (s) send(socket, s);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('act', (type, args, ack) => {
      const s = sessions.get(sid);
      // A refused tap usually means this screen was behind, so send it the latest state too.
      const done = (res) => {
        if (res?.error && s) send(socket, s);
        if (typeof ack === 'function') ack(res);
      };
      const action = Object.hasOwn(actions, type) && actions[type];
      if (!s || !action) return done({ error: 'Unknown action' });
      const [who, fn] = action;
      const a = args && typeof args === 'object' ? args : {};
      // The host may set retentions for any team (for a friend who is away). A Playing 12 stays private to its team.
      const teamId = socket.data.host && /^retention\./.test(type) && a.teamId ? a.teamId : socket.data.teamId;
      if (who === 'host' && !socket.data.host) return done({ error: 'Host only' });
      if (who === 'team' && !s.teams.some((t) => t.id === teamId)) return done({ error: 'You are not in a team' });
      const draft = structuredClone(s); // a failed action must not leave half a change behind
      try {
        fn(draft, a, teamId);
      } catch (e) {
        if (!(e instanceof E.RuleError)) console.error(e);
        return done({ error: e instanceof E.RuleError ? e.message : 'Something went wrong' });
      }
      commit(apply(s, draft));
      track({ type: 'action', name: type });
      done({ ok: true });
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

  // On a public server, auctions nobody has touched for IDLE_DAYS are removed (a last copy
  // stays in data/backups). Off by default, so saved games on the laptop are never deleted.
  const sweepIdle = () => {
    if (!cfg.idleDays) return;
    const cutoff = Date.now() - cfg.idleDays * 86400000;
    for (const s of [...sessions.values()]) {
      if (s.updatedAt < cutoff) {
        removeSession(s);
        console.log(`removed idle auction ${s.code}`);
      }
    }
  };
  const sweepEvents = () => store.purgeEvents(Date.now() - cfg.analyticsDays * 86400000);
  const sweep = () => {
    sweepIdle();
    sweepEvents();
  };
  sweep();
  const janitor = setInterval(sweep, 3600000);

  const ready = new Promise((ok, bad) => {
    http.once('error', bad);
    http.listen(port, () => {
      port = http.address().port;
      ok(port);
    });
  });

  return {
    ready,
    setShareUrl: (u) => {
      shareUrl = u;
    },
    setTunnel: (kind) => {
      tunnelKind = kind;
    },
    // Stops taking new work, closes every socket, then the database. Every action is already
    // saved when it happens, so nothing is lost; this just avoids cutting writes in half.
    close: () =>
      new Promise((ok) => {
        clearInterval(clock);
        clearInterval(janitor);
        [adminTries, creations, pinFails, visits].forEach((l) => l.stop());
        io.close(() => {
          store.close();
          ok();
        });
      }),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadDotEnv();
  let server;
  try {
    server = startServer();
  } catch (e) {
    console.error(`Cannot start: ${e.message}`);
    process.exit(1);
  }
  let tunnel = null;
  // Docker sends SIGTERM on stop and deploy; Ctrl+C sends SIGINT.
  let stopping = false;
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, async () => {
      if (stopping) return;
      stopping = true;
      console.log(`${sig} received, shutting down`);
      tunnel?.kill();
      const force = setTimeout(() => process.exit(1), 10000);
      force.unref();
      await server.close();
      process.exit(0);
    });
  }
  server.ready
    .then((port) => {
      console.log(`\n  Auction Room is running.\n  Open on this laptop:  http://localhost:${port}\n`);
      // Cloudflare quick tunnel (--share), ngrok (--ngrok, needs a free account) or localhost.run (--backup, slow).
      const TUNNELS = {
        '--share': [
          'Cloudflare',
          'cloudflared',
          ['tunnel', '--url', `http://localhost:${port}`],
          /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/,
        ],
        '--ngrok': ['ngrok', 'ngrok', ['http', String(port), '--log', 'stdout', '--log-format', 'logfmt'], /url=(https:\/\/[^\s"]+)/],
        '--backup': [
          'localhost.run',
          'ssh',
          [
            '-o',
            'StrictHostKeyChecking=accept-new',
            '-o',
            'ServerAliveInterval=30',
            '-o',
            'ExitOnForwardFailure=yes',
            '-R',
            `80:localhost:${port}`,
            'nokey@localhost.run',
          ],
          /https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.lhr\.life/,
        ],
      };
      const flag = Object.keys(TUNNELS).find((f) => process.argv.includes(f));
      if (!flag) return;
      const [label, cmd, args, pattern] = TUNNELS[flag];
      console.log(`  Creating a public link for your friends (${label})...`);
      server.setTunnel(flag === '--share' ? 'cloudflare' : 'forwarded');
      tunnel = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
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
    })
    .catch((e) => {
      console.error(e.code === 'EADDRINUSE' ? `Port ${process.env.PORT || 3000} is busy. Is the app already running?` : e);
      process.exit(1);
    });
}
