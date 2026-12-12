import { html, useState, useEffect, useRef } from '/vendor/htm.js';
import { money, ROLE, Avatar, Tags, TeamBadge, Brand, Icon, Modal, Confirm } from '/js/ui.js';
import { PlayerStage, TeamStrip, BidTrail, BidBar, HostBar, SetList, useSounds, myRtmTurn } from '/js/live.js';
import { Lobby, PlayersAdmin, Settings, Retention, Invite } from '/js/setup.js';
import { isMuted, toggleMute } from '/js/sound.js';

export function Room({ meta, room, token, leave }) {
  const { state, players, online, act } = room;
  const [tab, setTab] = useState('main');
  const [muted, setMuted] = useState(isMuted());
  const [menu, setMenu] = useState(false);
  const [pins, setPins] = useState(false);
  const before = useRef(state.phase);
  const rtmTurn = myRtmTurn(state);
  useSounds(state);
  useEffect(() => {
    setTab('main');
    // Show the host every team's PIN as soon as the auction gets going.
    const was = before.current;
    before.current = state.phase;
    if (state.me.host && ((was === 'lobby' && state.phase !== 'lobby') || (was === 'retention' && state.phase === 'live'))) setPins(true);
  }, [state.phase]);
  // An RTM decision must not be missed while looking at another tab.
  useEffect(() => { if (rtmTurn) { setTab('main'); navigator.vibrate?.([80, 60, 80]); } }, [rtmTurn, state.current?.stage]);

  const { host } = state.me;
  const main = { lobby: 'Lobby', retention: 'Retain', live: 'Auction', accel_select: 'Unsold', finished: 'Results' }[state.phase];
  const tabs = [
    ['main', state.phase === 'lobby' ? 'home' : 'gavel', main],
    ['teams', 'squads', 'Squads'],
    ['players', 'list', 'Players'],
    ...(host ? [['settings', 'rules', 'Rules']] : []),
  ];
  const live = tab === 'main' && state.phase === 'live';

  return html`<div class="room">
    <header class="top">
      <button class="icon brandbtn" aria-label="Home" onClick=${() => { location.hash = '/'; }}><${Brand} height=${30} /></button>
      <div class="grow"><b>${state.name}</b><small>Room ${state.code}${host ? ' · Host' : ''}</small></div>
      <span class="dot ${online ? 'on' : ''}" title=${online ? 'Connected' : 'Reconnecting'}></span>
      <button class="icon" aria-label=${muted ? 'Unmute' : 'Mute'} onClick=${() => setMuted(toggleMute())}><${Icon} name=${muted ? 'mute' : 'sound'} /></button>
      <button class="icon" aria-label="Menu" onClick=${() => setMenu(true)}><${Icon} name="menu" /></button>
    </header>
    ${!online && html`<div class="banner">Connection lost. Trying to reconnect…</div>`}

    <div class="content ${live ? 'live' : ''} ${live && state.me.teamId ? 'bidding' : ''}">
      ${tab === 'main' && state.phase === 'lobby' && html`<${Lobby} meta=${meta} room=${room} token=${token} />`}
      ${tab === 'main' && state.phase === 'retention' && html`<${Retention} room=${room} />`}
      ${live && html`<div class="livegrid">
        <div class="stack tight">
          <${PlayerStage} state=${state} players=${players} />
          <${HostBar} state=${state} players=${players} act=${act} />
          <${TeamStrip} state=${state} players=${players} />
          ${!host && html`<${SetList} state=${state} players=${players} act=${act} />`}
        </div>
        <aside class="desk"><${BidTrail} state=${state} /><${Feed} state=${state} /></aside>
      </div>`}
      ${tab === 'main' && state.phase === 'accel_select' && html`<${Unsold} state=${state} players=${players} act=${act} />`}
      ${tab === 'main' && state.phase === 'finished' && html`<${Results} state=${state} players=${players} act=${act} token=${token} />`}
      ${tab === 'teams' && html`<${Squads} state=${state} players=${players} act=${act} />`}
      ${tab === 'players' && html`<${PlayersAdmin} room=${room} token=${token} />`}
      ${tab === 'settings' && host && html`<${Settings} room=${room} />`}
    </div>

    <footer class="dock">
      ${tab === 'main' && html`<${BidBar} state=${state} players=${players} act=${act} />`}
      <nav>${tabs.map(([id, icon, label]) => html`<button key=${id} class=${tab === id ? 'on' : ''} onClick=${() => setTab(id)}>
        <${Icon} name=${icon} />${label}</button>`)}</nav>
    </footer>

    ${menu && html`<${Modal} title="Menu" onClose=${() => setMenu(false)}>
      <div class="stack">
        ${host && html`<button class="btn gold block" onClick=${() => { setMenu(false); setPins(true); }}>Team PINs and invite</button>`}
        <a class="btn block" href="/api/export?token=${token}">Download Excel</a>
        <a class="btn block" href="#/screen/${state.code}" target="_blank" rel="noopener">Big-screen view</a>
        <button class="btn ghost block" onClick=${() => { setMenu(false); leave(); }}>Switch team / leave</button>
      </div>
    </${Modal}>`}
    ${pins && host && html`<${Pins} meta=${meta} state=${state} onClose=${() => setPins(false)} />`}
  </div>`;
}

function Pins({ meta, state, onClose }) {
  return html`<${Modal} title="Team PINs" onClose=${onClose}>
    <div class="stack tight">
      ${state.teams.map((t) => html`<div key=${t.id} class="prow">
        <${TeamBadge} t=${t} /><div class="grow"><b>${t.name}</b><small>${t.online.length ? `Online: ${t.online.join(', ')}` : 'Not joined yet'}</small></div>
        <b class="code">${t.pin}</b></div>`)}
      <${Invite} meta=${meta} state=${state} />
      <button class="btn gold block" onClick=${onClose}>Done</button>
    </div>
  </${Modal}>`;
}

function Feed({ state }) {
  const items = state.log.filter((e) => e.type !== 'bid').slice(-10).reverse();
  return html`<div class="card feed"><h3>Latest</h3>${items.map((e, i) => html`<p key=${e.at + '' + i} class=${e.type}>${e.text}</p>`)}</div>`;
}

// Every team at a glance: players per role against the minimum, and how many more to buy.
function Summary({ state, players, open, onPick }) {
  const roles = Object.keys(ROLE);
  const { squadMin, squadMax, roleMin, overseasMax } = state.settings;
  return html`<div class="card table">
    <table>
      <thead><tr><th>Team</th><th>Players</th>${roles.map((r) => html`<th key=${r}>${r}</th>`)}<th>OS</th><th>Need</th><th>Left</th></tr></thead>
      <tbody>${state.teams.map((t) => {
        const q = players.filter((p) => p.soldTo === t.id);
        const count = (r) => q.filter((p) => p.role === r).length;
        const need = Math.max(squadMin - q.length, roles.reduce((n, r) => n + Math.max(0, roleMin[r] - count(r)), 0), 0);
        const os = q.filter((p) => p.overseas).length;
        return html`<tr key=${t.id} class=${t.id === open ? 'on' : ''} onClick=${() => onPick(t.id)}>
          <th><${TeamBadge} t=${t} size=${22} />${t.short}</th>
          <td>${q.length}</td>
          ${roles.map((r) => html`<td key=${r} class=${count(r) < roleMin[r] ? 'short' : 'ok'}>${count(r)}/${roleMin[r]}</td>`)}
          <td class=${os >= overseasMax ? 'short' : ''}>${os}</td>
          <td class=${need ? 'short' : 'ok'}>${need}</td>
          <td><b>${+(t.left / 100).toFixed(2)}</b></td>
        </tr>`;
      })}</tbody>
    </table>
    <small>Role columns show have / minimum. Need = players still to buy (squad ${squadMin}–${squadMax}). OS = overseas, max ${overseasMax}. Left = ₹ Cr. Tap a team for its squad.</small>
  </div>`;
}

function Squads({ state, players, act }) {
  const [open, setOpen] = useState(state.me.teamId || state.teams[0]?.id);
  const t = state.teams.find((x) => x.id === open) || state.teams[0];
  const detail = useRef(null);
  if (!t) return html`<p class="empty">No teams yet.</p>`;
  const q = players.filter((p) => p.soldTo === t.id).sort((a, b) => b.price - a.price);
  const canCancel = state.me.host && ['live', 'accel_select', 'finished'].includes(state.phase);
  const pick = (id) => { setOpen(id); setTimeout(() => detail.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30); };
  return html`<div class="page">
    <${Summary} state=${state} players=${players} open=${t.id} onPick=${pick} />
    <div class="card teamhead" ref=${detail} style=${{ '--c': t.color }}>
      <${TeamBadge} t=${t} size=${48} />
      <div class="grow"><h2>${t.name}</h2><small>${q.length}/${state.settings.squadMax} players · spent ${money(t.spent)} · left ${money(t.left)} · RTM ${t.rtmLeft}</small></div>
    </div>
    ${!q.length && html`<p class="empty">No players yet.</p>`}
    ${Object.keys(ROLE).map((r) => {
      const list = q.filter((p) => p.role === r);
      return list.length ? html`<section key=${r}><h3>${ROLE[r]}s <span class="count">${list.length}</span></h3>
        ${list.map((p) => html`<div key=${p.id} class="prow">
          <${Avatar} p=${p} />
          <div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div>
          <div class="right"><b>${money(p.price)}</b><small>${p.via === 'retained' ? 'Retained' : p.via === 'rtm' ? 'RTM' : 'Auction'}</small></div>
          ${canCancel && p.via !== 'retained' && html`<${Confirm} class="btn small" ask="Sure?" onYes=${() => act('cancel', { playerId: p.id })}><${Icon} name="undo" size=${16} /></${Confirm}>`}
        </div>`)}
      </section>` : null;
    })}
  </div>`;
}

function Unsold({ state, players, act }) {
  const list = players.filter((p) => p.status === 'unsold');
  const skipped = players.filter((p) => p.status === 'skipped');
  const eligible = list.filter((p) => p.returns < state.settings.maxReturns);
  const [picked, setPicked] = useState(new Set());
  const [discount, setDiscount] = useState(0);
  const flip = (id) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return html`<div class="page">
    <h2>Unsold players</h2>
    ${!state.me.host && html`<p class="muted">The host is choosing who comes back. Tell them who you want!</p>`}
    ${!list.length && html`<p class="empty">Nobody is unsold.</p>`}
    ${state.me.host && html`<div class="card stack">
      <div class="row wrap">
        <button class="btn small" onClick=${() => setPicked(new Set(eligible.map((p) => p.id)))}>Select all (${eligible.length})</button>
        <button class="btn small" onClick=${() => setPicked(new Set())}>Clear</button>
        <label class="inline">Cut base price by <input type="number" min="0" max="90" value=${discount} onInput=${(e) => setDiscount(e.target.value)} />%</label>
      </div>
      <div class="row">
        <button class="btn gold grow" disabled=${!picked.size} onClick=${() => act('accel', { ids: [...picked], discount: Number(discount) })}>Start accelerated round (${picked.size})</button>
        <${Confirm} class="btn danger" onYes=${() => act('finish')}>Finish</${Confirm}>
      </div></div>`}
    ${list.map((p) => {
      const ok = p.returns < state.settings.maxReturns;
      return html`<label key=${p.id} class="prow ${ok ? '' : 'off'}">
        ${state.me.host && html`<input type="checkbox" disabled=${!ok} checked=${picked.has(p.id)} onChange=${() => flip(p.id)} />`}
        <${Avatar} p=${p} />
        <div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div>
        <div class="right"><b>${money(p.base)}</b>${!ok && html`<small>No more returns</small>`}</div>
      </label>`;
    })}
    ${skipped.length > 0 && html`<h3>Skipped</h3>`}
    ${skipped.map((p) => html`<div key=${p.id} class="prow">
      <${Avatar} p=${p} /><div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div><b>${money(p.base)}</b>
      ${state.me.host && html`<button class="btn small gold" onClick=${() => act('bringBack', { playerId: p.id })}>Bring back</button>`}
    </div>`)}
  </div>`;
}

function Results({ state, players, act, token }) {
  const bought = players.filter((p) => p.status === 'sold').sort((a, b) => b.price - a.price);
  const teamOf = (p) => state.teams.find((t) => t.id === p.soldTo);
  return html`<div class="page">
    <div class="hero small"><${Brand} height=${60} /><h2>Auction complete</h2></div>
    <a class="btn gold block" href="/api/export?token=${token}">Download full report (Excel)</a>
    ${state.me.host && html`<${Confirm} class="btn ghost block" onYes=${() => act('reopen')}>Reopen auction</${Confirm}>`}
    <${TeamStrip} state=${state} players=${players} />
    <h3>Biggest buys</h3>
    ${bought.slice(0, 8).map((p, i) => html`<div key=${p.id} class="prow">
      <span class="rank">${i + 1}</span><${Avatar} p=${p} />
      <div class="grow"><b>${p.name}</b><small>${teamOf(p)?.name}</small></div><b>${money(p.price)}</b></div>`)}
  </div>`;
}
