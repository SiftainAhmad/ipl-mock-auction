import { html, render, useState, useEffect, useRef, useCallback } from '/vendor/htm.js';
import {
  api,
  adminToken,
  toast,
  Toasts,
  TeamBadge,
  Modal,
  Brand,
  Icon,
  setLogos,
  tint,
  FEEDBACK_URL,
  deviceId,
  trackVisit,
  ListChoice,
} from '/js/ui.js';
import { Room } from '/js/room.js';
import { Screen } from '/js/screen.js';
import { RulesPage } from '/js/xi.js';
import { attachWalkthrough } from '/js/walkthrough.js';

const readRoute = () => {
  const [, page = '', code = ''] = location.hash.split('/');
  return { page, code: code.toUpperCase() };
};
export const go = (path) => {
  location.hash = path;
};
const key = (code, screen) => `${screen ? 'screen' : 'tok'}:${code}`;
const hostKey = (code) => `host:${code}`; // the host PIN, kept on the device that created the auction

const PHASE = { lobby: 'Setting up', retention: 'Retention', live: 'Live', accel_select: 'Unsold round', finished: 'Finished' };

// ---------- the rooms this device belongs to ----------
// Rooms hidden from the home page, on this device only (the sign-in is kept).
const HIDDEN = 'hiddenRooms';
const hiddenRooms = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(HIDDEN)) || []);
  } catch {
    return new Set();
  }
};
const setHidden = (code, hide) => {
  const h = hiddenRooms();
  if (hide) h.add(code);
  else h.delete(code);
  localStorage.setItem(HIDDEN, JSON.stringify([...h]));
};
const RECENT = 7 * 24 * 3600 * 1000; // a hosted room nobody has joined stays on home for a week
// Rooms this device hosts (holds the host PIN) or plays in (holds a sign-in), newest first. Nobody
// else's room is ever listed: friends arrive through the invite link or the room code.
async function myRooms() {
  const rooms = new Map();
  for (const k of Object.keys(localStorage)) {
    const [, kind, c] = /^(tok|host):([A-Z0-9]{5})$/.exec(k) || [];
    if (kind) rooms.set(c, { ...rooms.get(c), [kind]: localStorage.getItem(k) });
  }
  const found = await Promise.all(
    [...rooms].map(([c, r]) =>
      api(`/api/room/${c}`, { token: r.tok }).then(
        (room) => ({ ...room, hosting: !!r.host || !!room.you?.host }),
        () => null,
      ),
    ),
  );
  return found.filter(Boolean).sort((a, b) => b.updatedAt - a.updatedAt);
}
// On the home page: not finished, not hidden, and in use (a team has joined, or you host it and used it lately).
const onHome = (r, hidden) =>
  r.phase !== 'finished' && !hidden.has(r.code) && (r.joined > 0 || (r.hosting && Date.now() - r.updatedAt < RECENT));
const useMyRooms = () => {
  const [rooms, setRooms] = useState(null);
  const [hidden, setHiddenState] = useState(hiddenRooms);
  useEffect(() => {
    myRooms().then(setRooms);
  }, []);
  const hide = (code, on) => {
    setHidden(code, on);
    setHiddenState(hiddenRooms());
  };
  return { rooms, hidden, hide };
};

function Home({ meta }) {
  const [sessions, setSessions] = useState(null);
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const load = () =>
    meta.admin &&
    api('/api/sessions')
      .then(setSessions)
      .catch((e) => toast(e.message));
  useEffect(load, [meta.admin]);
  const { rooms, hidden, hide } = useMyRooms();
  const mine = meta.admin ? [] : (rooms || []).filter((r) => onHome(r, hidden));
  const pastCount = meta.admin ? 0 : (rooms || []).length - mine.length;
  const [showPast, setShowPast] = useState(false);
  const live = sessions?.filter((x) => x.phase !== 'finished');
  const finished = sessions?.filter((x) => x.phase === 'finished');

  const importFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { code: c } = await api('/api/import', { method: 'POST', file });
      toast('Auction restored', 'good');
      go(`/room/${c}`);
    } catch (err) {
      toast(err.message);
    }
  };
  // Every usage event so far, for analysis in a spreadsheet or notebook. Admin only.
  const downloadUsage = async () => {
    const r = await fetch('/api/admin/events.csv', { headers: adminToken() ? { 'x-admin-token': adminToken() } : {} });
    if (!r.ok) return toast('Could not download the usage data');
    const link = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(await r.blob()),
      download: 'auction-room-usage.csv',
    });
    link.click();
    URL.revokeObjectURL(link.href);
  };
  const remove = async (id) => {
    await api(`/api/sessions/${id}`, { method: 'DELETE' }).catch((e) => toast(e.message));
    load();
  };

  return html`<main class="home">
    <div class="masthead">
      <div class="hero">
        <div class="stripes" aria-hidden="true">${meta.franchises.map((f) => html`<i key=${f.code} style=${tint(f)}><${TeamBadge} t=${f} size=${96} on /></i>`)}</div>
        <${Walkthrough} />
      </div>
      <h1>Auction <span>Room</span></h1>
      <p class="tagline">The cricket auction game for friends</p>
    </div>

    <section class="pitch">
      <p class="lead">
        Bid live with your friends, build your Playing 12, then let <b>ChatGPT, Claude and Gemini rank every team and crown the winner</b>.
      </p>
      <ol class="journey">
        <li><b>Create a room</b><span>Pick the franchises</span></li>
        <li><b>Invite your gang</b><span>Share the room code</span></li>
        <li><b>Bid live</b><span>RTM, trades, accelerated rounds</span></li>
        <li><b>🏆 Who won?</b><span>AI ranks every team</span></li>
      </ol>
      <p class="friends">
        <b>Made for friend groups.</b>${' '}
        <span class="long">One of you creates an auction and shares the room code; everyone else joins with it. There's no matchmaking with
          strangers, so bring your gang.</span>
        <span class="short">Share a room code, bring your gang.</span>
      </p>
    </section>

    <div class="desk">
      <form class="join-code" onSubmit=${(e) => {
        e.preventDefault();
        if (code.length === 5) go(`/room/${code}`);
      }}>
        <label for="code">Join with a room code</label>
        <div class="row">
          <input id="code" value=${code} maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="ABCDE"
            onInput=${(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          <button class="btn main" disabled=${code.length !== 5}>Join</button>
        </div>
      </form>

      ${
        meta.admin &&
        html`<section>
        <div class="row between listhead">
          <h2>Your auctions</h2>
          <div class="row">
            <button class="btn" onClick=${downloadUsage}>Usage data (CSV)</button>
            <label class="btn">Import Excel<input type="file" accept=".xlsx" hidden onChange=${importFile} /></label>
            <button class="btn main" onClick=${() => setCreating(true)}>New auction</button>
          </div>
        </div>
        ${sessions?.length === 0 && html`<p class="empty">No auctions yet. Create one to get a room code for your friends.</p>`}
        ${live?.map((s) => html`<${SessionCard} key=${s.id} s=${s} onDelete=${() => remove(s.id)} />`)}
        ${
          finished?.length > 0 &&
          html`<button class="fold" aria-expanded=${showPast} onClick=${() => setShowPast(!showPast)}>
          Past auctions (${finished.length})<${Icon} name=${showPast ? 'up' : 'down'} size=${18} /></button>
          ${showPast && finished.map((s) => html`<${SessionCard} key=${s.id} s=${s} onDelete=${() => remove(s.id)} />`)}`
        }
      </section>`
      }
      ${
        !meta.admin &&
        html`<section class="current">
        <h2>Start your own</h2>
        <p class="muted">Pick the teams, and you become the host.</p>
        <button class="btn block big" onClick=${() => setCreating(true)}>New auction</button>
      </section>`
      }
      ${
        mine.length > 0 &&
        html`<section class="mine">
        <h2>Your auctions</h2>
        ${mine.map((r) => html`<${RoomRow} key=${r.code} r=${r} onHide=${() => hide(r.code, true)} />`)}
      </section>`
      }
      ${pastCount > 0 && html`<a class="link" href="#/past">Past auctions (${pastCount})</a>`}
      <a class="link" href="/how-to-play/">How to play: the full guide</a>
      <a class="link" href="#/ranking">How the AI ranks teams after the auction</a>
    </div>
    ${creating && html`<${Create} meta=${meta} onClose=${() => setCreating(false)} />`}
    <${Footer} meta=${meta} />
  </main>`;
}

// Fan-project notice, and the admin sign-in for the server (the laptop is admin already).
function Footer({ meta }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const signIn = async (e) => {
    e.preventDefault();
    try {
      const { token } = await api('/api/admin/login', { method: 'POST', body: { key } });
      localStorage.setItem('admin', token);
      location.reload();
    } catch (err) {
      toast(err.message);
    }
  };
  const signOut = () => {
    localStorage.removeItem('admin');
    location.reload();
  };
  return html`<footer class="fineprint">
    <p>A fan-made game for friends. Not affiliated with or endorsed by the IPL, the BCCI or any franchise.
      Team names, logos and player photos belong to their owners. If you hold rights to any of them and want them removed,${' '}
      <a class="portfolio" href="https://siftainahmad.com" target="_blank" rel="noopener noreferrer">contact me at siftainahmad.com</a> and I will take them down.</p>
    <div class="footlinks">
    ${FEEDBACK_URL && html`<a href=${FEEDBACK_URL} target="_blank" rel="noopener noreferrer">Send feedback</a>`}
    <a href="#/privacy">Privacy</a>
    ${
      meta.adminLogin &&
      (adminToken()
        ? html`<button class="link" onClick=${signOut}>Sign out of admin</button>`
        : !meta.admin && html`<button class="link" onClick=${() => setOpen(true)}>Admin</button>`)
    }
    </div>
    ${
      open &&
      html`<${Modal} title="Admin sign-in" onClose=${() => setOpen(false)}>
      <form class="stack" onSubmit=${signIn}>
        <label>Admin key<input type="password" value=${key} autocomplete="current-password" onInput=${(e) => setKey(e.target.value)} /></label>
        <button class="btn main block" disabled=${!key}>Sign in</button>
      </form>
    </${Modal}>`
    }
  </footer>`;
}

// Team picker shared by the create and join forms.
function Franchises({ teams, isOn, onPick }) {
  const any = teams.some(isOn);
  return html`<div class="franchises ${any ? 'choosing' : ''}">${teams.map(
    (t) => html`<button type="button" key=${t.id || t.code} style=${tint(t)}
    class="franchise ${isOn(t) ? 'on' : ''}" aria-pressed=${isOn(t)} onClick=${() => onPick(t)}>
    <${TeamBadge} t=${t} size=${52} on /><b>${t.short || t.code}</b><small>${t.name}</small>
    ${isOn(t) && html`<span class="tick"><${Icon} name="check" size=${16} /></span>`}</button>`,
  )}</div>`;
}

function SessionCard({ s, onDelete }) {
  const [sure, setSure] = useState(false);
  return html`<div class="session">
    <button class="open" onClick=${() => go(`/room/${s.code}`)}>
      <strong>${s.name}</strong>
      <small><b class=${s.phase}>${PHASE[s.phase]}</b>, ${s.sold} sold, room ${s.code}, ${new Date(s.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
      <span class="row wrap">${s.teams.map((t) => html`<${TeamBadge} key=${t.id} t=${t} size=${32} />`)}</span>
    </button>
    <button class="btn" onClick=${() => go(`/room/${s.code}`)}>${s.phase === 'lobby' || s.phase === 'finished' ? 'Open' : 'Resume'}</button>
    <button class="icon" aria-label="Delete auction" onClick=${() => setSure(true)}><${Icon} name="trash" size=${18} /></button>
    ${
      sure &&
      html`<${Modal} title="Delete this auction?" onClose=${() => setSure(false)}>
      <p class="gap">"${s.name}" will be removed from the list. A last copy stays in the <code>data/backups</code> folder.</p>
      <button class="btn danger block" onClick=${() => {
        setSure(false);
        onDelete();
      }}>Delete</button>
    </${Modal}>`
    }
  </div>`;
}

// One of this device's rooms: name, your role in it, how far it has got, and how many teams are in.
function RoomRow({ r, onHide, onShow }) {
  const team = r.teams.find((t) => t.id === r.you?.team);
  return html`<div class="session myroom">
    <button class="open" onClick=${() => go(`/room/${r.code}`)}>
      <strong>${r.name}</strong>
      <small>
        <span class="you">${r.hosting && html`<i>Host</i>`}${team && html`<${TeamBadge} t=${team} size=${22} /><i>${team.short}</i>`}</span>
        <span><b class=${r.phase}>${PHASE[r.phase]}</b>, ${r.joined} of ${r.teams.length} teams joined, room ${r.code}</span>
      </small>
    </button>
    <button class="btn" onClick=${() => go(`/room/${r.code}`)}>Open</button>
    ${onHide && html`<button class="btn quiet" onClick=${onHide}>Hide</button>`}
    ${onShow && html`<button class="btn quiet" onClick=${onShow}>Show on home</button>`}
  </div>`;
}

// Finished, hidden and inactive rooms of this device, so the home page only shows the ones in play.
function PastRooms() {
  const { rooms, hidden, hide } = useMyRooms();
  const past = (rooms || []).filter((r) => !onHome(r, hidden));
  const why = (r) => (r.phase === 'finished' ? 'Finished' : hidden.has(r.code) ? 'Hidden' : 'Nobody joined');
  return html`<main class="home rules past">
    <header class="top"><a class="btn small" href="#/">Home</a></header>
    <h1>Past auctions</h1>
    <p class="muted">Finished auctions, the ones you hid, and rooms nobody joined. Only this device sees this list.</p>
    ${!rooms && html`<p class="empty">Loading…</p>`}
    ${rooms && past.length === 0 && html`<p class="empty">Nothing here yet.</p>`}
    ${past.map(
      (r) => html`<div key=${r.code}>
        <span class="label">${why(r)}</span>
        <${RoomRow} r=${r} onShow=${hidden.has(r.code) && onHome(r, new Set()) ? () => hide(r.code, false) : null} />
      </div>`,
    )}
  </main>`;
}

function Create({ meta, onClose }) {
  const [name, setName] = useState(`Auction Room, ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`);
  const [picked, setPicked] = useState([]);
  const [list, setList] = useState('top');
  const flip = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const submit = async (e) => {
    e.preventDefault();
    if (picked.length < 2) return;
    try {
      const preset = list === 'custom' ? 'all' : list;
      const { code, hostPin } = await api('/api/sessions', { method: 'POST', body: { name, teams: picked, preset } });
      localStorage.setItem(hostKey(code), hostPin);
      if (list === 'custom') toast('Choose your players under Players, then Choose players', 'good');
      go(`/room/${code}`);
    } catch (err) {
      toast(err.message);
    }
  };
  return html`<${Modal} title="New auction" onClose=${onClose} wide>
    <form onSubmit=${submit} class="stack">
      <label>Name<input value=${name} maxlength="60" onInput=${(e) => setName(e.target.value)} /></label>
      <span class="label">Tap the franchises that are playing (you can change this later)</span>
      <${Franchises} teams=${meta.franchises} isOn=${(f) => picked.includes(f.code)} onPick=${(f) => flip(f.code)} />
      ${meta.presets && html`<span class="label">Players in the auction (you can change this in the lobby)</span><${ListChoice} presets=${meta.presets} value=${list} onChange=${setList} />`}
      <button class="btn main block" disabled=${picked.length < 2}>
        ${picked.length < 2 ? `Pick at least 2 teams${picked.length ? ' (1 picked)' : ''}` : `Create auction with ${picked.length} teams`}</button>
    </form>
  </${Modal}>`;
}

function Join({ meta, code, onJoined }) {
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [teamId, setTeamId] = useState('');
  const [pin, setPin] = useState('');
  const [savedPin, setSavedPin] = useState(() => localStorage.getItem(hostKey(code)) || '');
  const isHost = meta.admin || !!savedPin;
  const [hostPin, setHostPin] = useState(savedPin);
  const [name, setName] = useState(localStorage.getItem('name') || '');
  const [asHost, setAsHost] = useState(false);
  useEffect(() => {
    api(`/api/room/${code}`)
      .then(setRoom)
      .catch((e) => setError(e.message));
  }, [code]);

  const join = async (extra) => {
    try {
      localStorage.setItem('name', name);
      const { token } = await api('/api/join', { method: 'POST', body: { code, name, ...extra } });
      localStorage.setItem(key(code), token);
      onJoined(token);
    } catch (e) {
      // A saved host PIN that no longer works (changed, or a mistyped link) is forgotten,
      // so the "I am hosting" box comes back.
      if (extra.hostPin && savedPin && /PIN/.test(e.message)) {
        localStorage.removeItem(hostKey(code));
        setSavedPin('');
        setHostPin('');
      }
      toast(e.message);
    }
  };

  if (error) return html`<main class="home"><p class="empty">${error}</p><button class="btn" onClick=${() => go('/')}>Back</button></main>`;
  if (!room) return html`<main class="home"><p class="empty">Loading…</p></main>`;
  return html`<main class="home join">
    <header class="top"><span class="brandbox"><${Brand} height=${28} word /></span><span class="grow"></span>
      <button class="btn small" onClick=${() => go('/')}>${meta.admin ? 'All auctions' : 'Home'}</button></header>
    <h1>${room.name}</h1>
    <form class="stack loose" onSubmit=${(e) => {
      e.preventDefault();
      join({ teamId, pin, ...(asHost || savedPin ? { hostPin } : {}) });
    }}>
      <label>Your name<input value=${name} maxlength="24" autocomplete="nickname" onInput=${(e) => setName(e.target.value)} /></label>
      <span class="label">Pick your team</span>
      ${!room.teams.length && html`<p class="empty">The host has not added teams yet.</p>`}
      <${Franchises} teams=${room.teams} isOn=${(t) => teamId === t.id} onPick=${(t) => setTeamId(teamId === t.id ? '' : t.id)} />
      ${
        !isHost &&
        !asHost &&
        teamId &&
        html`<label>Team PIN<input value=${pin} inputmode="numeric" maxlength="8" onInput=${(e) => setPin(e.target.value)} />
        <small class="muted">Forgot it? The host can see every team's PIN under <em>Team PINs</em>.</small></label>`
      }
      ${!isHost && html`<label class="check"><input type="checkbox" checked=${asHost} onChange=${(e) => setAsHost(e.target.checked)} /> I am hosting this auction</label>`}
      ${!isHost && asHost && html`<label>Host PIN<input value=${hostPin} inputmode="numeric" maxlength="8" onInput=${(e) => setHostPin(e.target.value)} /></label>`}
      <button class="btn main block big" disabled=${!teamId && !(isHost || asHost)}>
        ${teamId ? 'Enter the auction' : isHost ? 'Enter as host only' : asHost ? 'Enter as host' : 'Pick a team'}</button>
      <button type="button" class="link" onClick=${() => go(`/screen/${code}`)}>Open the TV view instead</button>
    </form>
  </main>`;
}

// Owns the live connection for one room. Phones freeze background pages and often keep a dead
// connection open, so whenever the page is shown again it checks in with the server at once
// and reconnects if there is no quick answer.
export function useRoom(code, token, onRejected) {
  const [state, setState] = useState(null);
  const [players, setPlayers] = useState([]);
  const [online, setOnline] = useState(true);
  const socket = useRef(null);
  useEffect(() => {
    if (!token) return;
    const s = window.io({
      // A function, so every reconnect says whether the page is on screen right now.
      auth: (cb) => cb({ token, device: deviceId(), away: document.visibilityState === 'hidden' }),
      transports: ['websocket', 'polling'], // straight to WebSocket; long-polling only if it is blocked
      tryAllTransports: true,
      reconnectionDelay: 250,
      reconnectionDelayMax: 2000,
      timeout: 5000,
    });
    socket.current = s;
    // The red banner waits a moment, so a quick blip while switching apps doesn't flash it.
    let bannerTimer;
    s.on('connect', () => {
      clearTimeout(bannerTimer);
      setOnline(true);
    });
    const lost = () => {
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => setOnline(false), 1500);
    };
    s.on('disconnect', lost);
    s.on('connect_error', (e) => {
      lost();
      if (e.message === 'unauthorized') onRejected();
    });
    s.on('state', (v) => setState({ ...v, skew: v.now - Date.now() }));
    s.on('players', setPlayers);
    s.on('alert', ({ text, kind }) => toast(text, kind));
    s.on('gone', () => {
      toast('This auction was deleted');
      go('/');
    });

    const fresh = () => {
      s.disconnect();
      s.connect();
    };
    const checkIn = () => {
      if (document.visibilityState === 'hidden') return;
      if (!s.connected) return fresh(); // skip the remaining back-off wait
      s.timeout(1500).emit('sync', (err) => err && fresh());
    };
    // Live or away: everyone sees whether a team has the auction on screen.
    const tellPresence = () => s.connected && s.emit('presence', { away: document.visibilityState === 'hidden' });
    document.addEventListener('visibilitychange', checkIn);
    document.addEventListener('visibilitychange', tellPresence);
    addEventListener('pageshow', checkIn);
    addEventListener('online', checkIn);
    addEventListener('focus', checkIn);
    return () => {
      document.removeEventListener('visibilitychange', checkIn);
      document.removeEventListener('visibilitychange', tellPresence);
      removeEventListener('pageshow', checkIn);
      removeEventListener('online', checkIn);
      removeEventListener('focus', checkIn);
      clearTimeout(bannerTimer);
      s.close();
      setState(null);
    };
  }, [code, token]);

  // A tap made while reconnecting waits up to 4 s for the connection rather than being lost.
  // Bids carry the price shown on the button, so a late or repeated tap can never overpay.
  const act = useCallback(
    (type, args = {}) =>
      new Promise((done) => {
        const s = socket.current;
        if (!s) return done(false);
        const send = () =>
          s.timeout(5000).emit('act', type, args, (err, res) => {
            if (err) {
              toast('No answer from the server. Check your internet and tap again.');
              s.disconnect();
              s.connect();
              return done(false);
            }
            if (res?.error) {
              toast(res.error);
              return done(false);
            }
            done(true);
          });
        if (s.connected) return send();
        const wait = setTimeout(() => {
          s.off('connect', resume);
          toast('Still reconnecting. Tap again in a moment.');
          done(false);
        }, 4000);
        function resume() {
          clearTimeout(wait);
          send();
        }
        s.once('connect', resume);
        if (!s.active) s.connect();
      }),
    [],
  );

  return { state, players, online, act };
}

function Gate({ meta, code, screen }) {
  const [token, setToken] = useState(() => localStorage.getItem(key(code, screen)));
  useEffect(() => setToken(localStorage.getItem(key(code, screen))), [code, screen]);
  useEffect(() => {
    if (!screen || token) return;
    api('/api/join', { method: 'POST', body: { code, role: 'screen', name: 'Screen' } })
      .then(({ token: t }) => {
        localStorage.setItem(key(code, true), t);
        setToken(t);
      })
      .catch((e) => toast(e.message));
  }, [code, screen, token]);
  const leave = () => {
    localStorage.removeItem(key(code, screen));
    setToken(null);
  };
  const room = useRoom(code, token, leave);

  if (!token) return screen ? html`<p class="empty">Connecting…</p>` : html`<${Join} meta=${meta} code=${code} onJoined=${setToken} />`;
  if (!room.state || !room.players.length) return html`<p class="empty">Connecting…</p>`;
  return screen ? html`<${Screen} meta=${meta} room=${room} />` : html`<${Room} meta=${meta} room=${room} token=${token} leave=${leave} />`;
}

function App() {
  const [route, setRoute] = useState(readRoute);
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    const change = async () => {
      try {
        const m = await api('/api/meta');
        setLogos(m.franchises);
        setMeta(m);
        setRoute(readRoute());
      } catch {
        /* the host laptop is unreachable; the next navigation retries */
      }
    };
    addEventListener('hashchange', change);
    change();
    return () => removeEventListener('hashchange', change);
  }, []);
  // One visit per page opened (home, room, screen, ranking, privacy).
  useEffect(() => trackVisit(route.page || 'home'), [route.page, route.code]);
  if (!meta) return html`<p class="empty">Loading…</p>`;
  const inRoom = (route.page === 'room' || route.page === 'screen') && route.code;
  return html`
    ${
      route.page === 'ranking'
        ? html`<${RulesPage} />`
        : route.page === 'past'
          ? html`<${PastRooms} />`
          : route.page === 'privacy'
            ? html`<${Privacy} />`
            : inRoom
              ? html`<${Gate} key=${route.page + route.code} meta=${meta} code=${route.code} screen=${route.page === 'screen'} />`
              : html`<${Home} meta=${meta} />`
    }
    <${Toasts} />`;
}

// What is collected, in plain words. Linked from the footer.
function Privacy() {
  return html`<main class="home rules">
    <header class="top"><a class="btn small" href="#/">Home</a></header>
    <h1>Privacy</h1>
    <section>
      <p>Auction Room has no accounts and no advertising, and it uses no third-party trackers or cookies.</p>
      <h2>What is recorded</h2>
      <ul>
        <li><b>The names you type</b> (your name, the auction's name) are kept only with that auction, so your friends can see them.</li>
        <li><b>Usage, without names:</b> which page was opened, what happened in an auction (for example "a bid", "the auction finished"), and how long a phone stayed connected. Each browser gets a random id, so repeat visits can be counted; it is not linked to who you are.</li>
        <li><b>Where visits come from:</b> the website that sent you (only its name, like instagram.com) and campaign tags in the link.</li>
        <li><b>Rough location and device:</b> your time zone and language, your screen size and browser, and your internet address with the last part removed, so it points to a town or network, never to a home. The full address is not stored.</li>
      </ul>
      <h2>Why</h2>
      <p>To learn how the game is used, which parts to improve, and how people find it.</p>
      <h2>Your choices</h2>
      <p>If your browser sends "Do Not Track" or "Global Privacy Control", none of the usage above is recorded. Usage records are deleted after about 13 months.
        To ask about or remove your data, <a class="portfolio" href="https://siftainahmad.com" target="_blank" rel="noopener noreferrer">contact me at siftainahmad.com</a>.</p>
    </section>
  </main>`;
}

// The 46-second walkthrough at the top of the home page, loaded after the page (see walkthrough.js).
function Walkthrough() {
  const ref = useRef(null);
  useEffect(() => attachWalkthrough(ref.current), []);
  return html`<figure class="walkthrough" ref=${ref}>
    <div class="frame">
      <video data-src="/media/walkthrough.mp4" data-src-upright="/media/walkthrough-upright.mp4" poster="/media/walkthrough-poster.jpg"
        data-poster-upright="/media/walkthrough-upright-poster.jpg" width="1920" height="1080" muted playsinline preload="none"
        aria-label="A 46-second walkthrough on phones: the host sets the rules, MI win Jasprit Bumrah back with Right to Match at ₹24.75 Cr, RCB buy Virat Kohli for ₹23 Cr, MI trade Hardik Pandya to CSK for Ruturaj Gaikwad and Shivam Dube, MI pick their Playing 12, and ChatGPT, Claude and Gemini crown RCB the winner."></video>
      <button type="button" class="sound" aria-pressed="false" hidden><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg><span>Sound on</span></button>
    </div>
  </figure>`;
}

// index.html carries a plain-text summary for search engines and visitors without JavaScript;
// the app takes its place.
// A private host link (#/room/CODE/host/PIN) lets the host back in on any device. The part after # never
// reaches the server, so the PIN stays out of its logs. It is saved the way the creating device saves it,
// then removed from the address bar and from history before anything renders.
const hostLink = /^#\/room\/([A-Z0-9]{5})\/host\/(\d{4,8})$/i.exec(location.hash);
if (hostLink) {
  const roomCode = hostLink[1].toUpperCase();
  localStorage.setItem(hostKey(roomCode), hostLink[2]);
  history.replaceState(null, '', `#/room/${roomCode}`);
}

const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
