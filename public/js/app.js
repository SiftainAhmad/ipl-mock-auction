import { html, render, useState, useEffect, useRef, useCallback } from '/vendor/htm.js';
import { api, toast, Toasts, TeamBadge, Modal, Brand, Icon, setLogos } from '/js/ui.js';
import { Room } from '/js/room.js';
import { Screen } from '/js/screen.js';

const readRoute = () => {
  const [, page = '', code = ''] = location.hash.split('/');
  return { page, code: code.toUpperCase() };
};
export const go = (path) => { location.hash = path; };
const key = (code, screen) => `${screen ? 'screen' : 'tok'}:${code}`;

const PHASE = { lobby: 'Setting up', retention: 'Retention', live: 'Live', accel_select: 'Unsold round', finished: 'Finished' };

function Home({ meta }) {
  const [sessions, setSessions] = useState(null);
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const load = () => meta.local && api('/api/sessions').then(setSessions).catch((e) => toast(e.message));
  useEffect(load, [meta.local]);

  const importFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { code: c } = await api('/api/import', { method: 'POST', file });
      toast('Auction restored', 'good');
      go(`/room/${c}`);
    } catch (err) { toast(err.message); }
  };
  const remove = async (id) => {
    await api(`/api/sessions/${id}`, { method: 'DELETE' }).catch((e) => toast(e.message));
    load();
  };

  return html`<main class="home">
    <div class="hero">
      <${Brand} height=${74} />
      <h1>Weekend <em>Auction</em></h1>
      <p>Your own IPL auction night.</p>
    </div>

    <form class="card join-code" onSubmit=${(e) => { e.preventDefault(); if (code.length === 5) go(`/room/${code}`); }}>
      <label for="code">Have a room code?</label>
      <div class="row">
        <input id="code" value=${code} maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="ABCDE"
          onInput=${(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
        <button class="btn gold" disabled=${code.length !== 5}>Join</button>
      </div>
    </form>

    ${meta.local && html`<section>
      <div class="row between">
        <h2>Your auctions</h2>
        <div class="row">
          <label class="btn ghost">Import Excel<input type="file" accept=".xlsx" hidden onChange=${importFile} /></label>
          <button class="btn gold" onClick=${() => setCreating(true)}>New auction</button>
        </div>
      </div>
      ${sessions?.length === 0 && html`<p class="empty">No auctions yet. Create your first one.</p>`}
      ${sessions?.map((s) => html`<${SessionCard} key=${s.id} s=${s} onDelete=${() => remove(s.id)} />`)}
    </section>`}
    ${creating && html`<${Create} meta=${meta} onClose=${() => setCreating(false)} />`}
  </main>`;
}

function SessionCard({ s, onDelete }) {
  const [sure, setSure] = useState(false);
  return html`<div class="card session">
    <div class="grow" onClick=${() => go(`/room/${s.code}`)}>
      <strong>${s.name}</strong>
      <small><span class="pill ${s.phase}">${PHASE[s.phase]}</span> ${s.code} · ${s.sold} sold · ${new Date(s.updatedAt).toLocaleDateString()}</small>
      <div class="row wrap">${s.teams.map((t) => html`<${TeamBadge} key=${t.id} t=${t} size=${28} />`)}</div>
    </div>
    <button class="btn gold" onClick=${() => go(`/room/${s.code}`)}>${s.phase === 'lobby' ? 'Open' : 'Resume'}</button>
    <button class="icon" aria-label="Delete auction" onClick=${() => setSure(true)}><${Icon} name="trash" /></button>
    ${sure && html`<${Modal} title="Delete this auction?" onClose=${() => setSure(false)}>
      <p>"${s.name}" will be removed from the list. A last copy stays in the <code>data/backups</code> folder.</p>
      <button class="btn danger block" onClick=${() => { setSure(false); onDelete(); }}>Delete</button>
    </${Modal}>`}
  </div>`;
}

function Create({ meta, onClose }) {
  const [name, setName] = useState(`Weekend Auction ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`);
  const [picked, setPicked] = useState([]);
  const flip = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const submit = async (e) => {
    e.preventDefault();
    try {
      const { code } = await api('/api/sessions', { method: 'POST', body: { name, teams: picked } });
      go(`/room/${code}`);
    } catch (err) { toast(err.message); }
  };
  return html`<${Modal} title="New auction" onClose=${onClose}>
    <form onSubmit=${submit} class="stack">
      <label>Name<input value=${name} maxlength="60" onInput=${(e) => setName(e.target.value)} /></label>
      <span class="label">Which franchises are playing? (you can change this later)</span>
      <div class="franchises">
        ${meta.franchises.map((f) => html`<button type="button" key=${f.code} style=${{ '--c': f.color }}
          class="franchise ${picked.includes(f.code) ? 'on' : ''}" onClick=${() => flip(f.code)}>
          <${TeamBadge} t=${f} size=${40} /><b>${f.code}</b><small>${f.name}</small></button>`)}
      </div>
      <button class="btn gold block">Create auction</button>
    </form>
  </${Modal}>`;
}

function Join({ meta, code, onJoined }) {
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [teamId, setTeamId] = useState('');
  const [pin, setPin] = useState('');
  const [hostPin, setHostPin] = useState('');
  const [name, setName] = useState(localStorage.getItem('name') || '');
  const [asHost, setAsHost] = useState(false);
  useEffect(() => { api(`/api/room/${code}`).then(setRoom).catch((e) => setError(e.message)); }, [code]);

  const join = async (extra) => {
    try {
      localStorage.setItem('name', name);
      const { token } = await api('/api/join', { method: 'POST', body: { code, name, ...extra } });
      localStorage.setItem(key(code), token);
      onJoined(token);
    } catch (e) { toast(e.message); }
  };

  if (error) return html`<main class="home"><p class="empty">${error}</p><button class="btn" onClick=${() => go('/')}>Back</button></main>`;
  if (!room) return html`<main class="home"><p class="empty">Loading…</p></main>`;
  return html`<main class="home">
    ${meta.local && html`<button class="btn ghost" onClick=${() => go('/')}>← Back</button>`}
    <div class="center"><${Brand} height=${64} /></div>
    <h2 class="center">${room.name}</h2>
    <form class="card stack" onSubmit=${(e) => { e.preventDefault(); join({ teamId, pin, ...(asHost ? { hostPin } : {}) }); }}>
      <label>Your name<input value=${name} maxlength="24" placeholder="e.g. Arman" onInput=${(e) => setName(e.target.value)} /></label>
      <span class="label">Pick your team</span>
      ${!room.teams.length && html`<p class="empty">The host has not added teams yet.</p>`}
      <div class="franchises">
        ${room.teams.map((t) => html`<button type="button" key=${t.id} style=${{ '--c': t.color }}
          class="franchise ${teamId === t.id ? 'on' : ''}" onClick=${() => setTeamId(teamId === t.id ? '' : t.id)}>
          <${TeamBadge} t=${t} size=${40} /><b>${t.short}</b><small>${t.name}</small></button>`)}
      </div>
      ${!meta.local && teamId && html`<label>Team PIN (ask the host)<input value=${pin} inputmode="numeric" maxlength="8" onInput=${(e) => setPin(e.target.value)} /></label>`}
      ${!meta.local && html`<label class="check"><input type="checkbox" checked=${asHost} onChange=${(e) => setAsHost(e.target.checked)} /> I am the host (co-host)</label>`}
      ${!meta.local && asHost && html`<label>Host PIN<input value=${hostPin} inputmode="numeric" maxlength="8" onInput=${(e) => setHostPin(e.target.value)} /></label>`}
      <button class="btn gold block" disabled=${!teamId && !(meta.local || asHost)}>
        ${teamId ? 'Enter the auction' : meta.local ? 'Enter as host only' : asHost ? 'Enter as host' : 'Pick a team'}</button>
      <button type="button" class="btn ghost block" onClick=${() => go(`/screen/${code}`)}>Open big-screen view</button>
    </form>
  </main>`;
}

// Owns the live connection for one room.
export function useRoom(code, token, onRejected) {
  const [state, setState] = useState(null);
  const [players, setPlayers] = useState([]);
  const [online, setOnline] = useState(true);
  const socket = useRef(null);
  useEffect(() => {
    if (!token) return;
    const s = window.io({ auth: { token } });
    socket.current = s;
    s.on('connect', () => setOnline(true));
    s.on('disconnect', () => setOnline(false));
    s.on('connect_error', (e) => { setOnline(false); if (e.message === 'unauthorized') onRejected(); });
    s.on('state', (v) => setState({ ...v, skew: v.now - Date.now() }));
    s.on('players', setPlayers);
    s.on('gone', () => { toast('This auction was deleted'); go('/'); });
    return () => { s.close(); setState(null); };
  }, [code, token]);

  const act = useCallback((type, args = {}) => new Promise((done) => {
    const s = socket.current;
    if (!s?.connected) { toast('Reconnecting…'); return done(false); }
    s.timeout(6000).emit('act', type, args, (err, res) => {
      if (err || res?.error) { toast(err ? 'No answer from the host laptop' : res.error); return done(false); }
      done(true);
    });
  }), []);

  return { state, players, online, act };
}

function Gate({ meta, code, screen }) {
  const [token, setToken] = useState(() => localStorage.getItem(key(code, screen)));
  useEffect(() => setToken(localStorage.getItem(key(code, screen))), [code, screen]);
  useEffect(() => {
    if (!screen || token) return;
    api('/api/join', { method: 'POST', body: { code, role: 'screen', name: 'Screen' } })
      .then(({ token: t }) => { localStorage.setItem(key(code, true), t); setToken(t); })
      .catch((e) => toast(e.message));
  }, [code, screen, token]);
  const leave = () => { localStorage.removeItem(key(code, screen)); setToken(null); };
  const room = useRoom(code, token, leave);

  if (!token) return screen ? html`<p class="empty">Connecting…</p>` : html`<${Join} meta=${meta} code=${code} onJoined=${setToken} />`;
  if (!room.state || !room.players.length) return html`<p class="empty">Connecting…</p>`;
  return screen
    ? html`<${Screen} meta=${meta} room=${room} />`
    : html`<${Room} meta=${meta} room=${room} token=${token} leave=${leave} />`;
}

function App() {
  const [route, setRoute] = useState(readRoute);
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    const change = async () => {
      try {
        const m = await api('/api/meta');
        // Friends opening the bare link go straight to team and PIN for the current auction.
        if (!m.local && !readRoute().page) {
          const { code } = await api('/api/current');
          if (code) return location.replace(`#/room/${code}`);
        }
        setLogos(m.franchises);
        setMeta(m);
        setRoute(readRoute());
      } catch { /* the host laptop is unreachable; the next navigation retries */ }
    };
    addEventListener('hashchange', change);
    change();
    return () => removeEventListener('hashchange', change);
  }, []);
  if (!meta) return html`<p class="empty">Loading…</p>`;
  const inRoom = (route.page === 'room' || route.page === 'screen') && route.code;
  return html`
    ${inRoom
      ? html`<${Gate} key=${route.page + route.code} meta=${meta} code=${route.code} screen=${route.page === 'screen'} />`
      : html`<${Home} meta=${meta} />`}
    <${Toasts} />`;
}

render(html`<${App} />`, document.getElementById('app'));
