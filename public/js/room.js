import { html, useState, useEffect, useRef } from '/vendor/htm.js';
import {
  money,
  ROLE,
  Avatar,
  Cutout,
  Tags,
  RtmTag,
  TeamBadge,
  Brand,
  Icon,
  Modal,
  Confirm,
  tint,
  useWide,
  FEEDBACK_URL,
  download,
  toast,
} from '/js/ui.js';
import {
  PlayerStage,
  Takeover,
  TeamStrip,
  MyLine,
  BidTrail,
  BidBar,
  MiniBid,
  HostBar,
  Presence,
  PRESENCE,
  Reauction,
  VoteBanner,
  ProposeVotes,
  useSounds,
  myRtmTurn,
} from '/js/live.js';
import { Lobby, PlayersAdmin, Settings, Retention, Invite } from '/js/setup.js';
import { isMuted, toggleMute } from '/js/sound.js';
import { Trades, tradeAlerts } from '/js/trades.js';
import { StatSheet, SheetBid } from '/js/stats.js';
import { XIPicker, AllTwelves, JudgePanel, Ranking, useRules } from '/js/xi.js';

export function Room({ meta, room, token, leave }) {
  const { state, players, online, act } = room;
  const [tab, setTab] = useState('main');
  const [muted, setMuted] = useState(isMuted());
  const [menu, setMenu] = useState(false);
  const [pins, setPins] = useState(false);
  const [here, setHere] = useState(false);
  const [team, setTeam] = useState(state.me.teamId);
  const wide = useWide();
  const before = useRef(state.phase);
  const rtmTurn = myRtmTurn(state);
  useSounds(state);
  useEffect(() => {
    setTab('main');
    // Remind the host of every team's PIN when the retention window opens. Never when bidding starts:
    // the list would cover the first player and the Bid button while the clock runs.
    const was = before.current;
    before.current = state.phase;
    if (state.me.host && was === 'lobby' && state.phase === 'retention') setPins(true);
  }, [state.phase]);
  // An RTM decision must not be missed while looking at another tab.
  useEffect(() => {
    if (rtmTurn) {
      setTab('main');
      navigator.vibrate?.([80, 60, 80]);
    }
  }, [rtmTurn, state.current?.stage]);

  const { host } = state.me;
  const main = { lobby: 'Lobby', retention: 'Retain', live: 'Auction', accel_select: 'Unsold', finished: 'Results' }[state.phase];
  const running = ['live', 'accel_select'].includes(state.phase);
  const trading = (running && (state.settings.tradesEnabled || host)) || state.trades.some((t) => t.status === 'done');
  const alerts = tradeAlerts(state);
  const tabs = [
    ['main', main],
    ['teams', 'Squads'],
    ['players', 'Players'],
    ...(trading ? [['trades', alerts ? `Trades\u00a0(${alerts})` : 'Trades']] : []),
    // A team drafts its private Playing 12 during the auction; after it, the Results page has it.
    ...(running && state.me.teamId ? [['xi', 'My 12']] : []),
    // During the auction the host's Rules live in the Host panel, so the tabs match everyone else's.
    ...(host && (!running || tab === 'settings') ? [['settings', 'Rules']] : []),
  ];
  const live = tab === 'main' && state.phase === 'live';
  const openTeam = (id) => {
    setTeam(id);
    setTab('teams');
  };
  const nav = html`<nav>${tabs.map(
    ([id, label]) => html`<button key=${id} class=${tab === id ? 'on' : ''} aria-current=${tab === id ? 'page' : undefined}
    onClick=${() => setTab(id)}>${label}</button>`,
  )}</nav>`;
  const bidBar = tab === 'main' && html`<${BidBar} state=${state} players=${players} act=${act} />`;
  // A player sheet covers the bid bar, so while a player is on the block every sheet carries the
  // live bid at its top, as the other tabs do. Tapping the player there closes the sheet and opens
  // the auction.
  const sheetBid = (close) =>
    state.phase === 'live' &&
    state.current &&
    html`<div class="sheetbid"><${MiniBid} state=${state} players=${players} act=${act} onOpen=${() => {
      close();
      setTab('main');
    }} /></div>`;

  return html`<${SheetBid.Provider} value=${sheetBid}><div class="room ${live ? 'islive' : ''}">
    <div class="topwrap">
    <header class="top">
      <button class="brandbox" aria-label="Home" onClick=${() => {
        location.hash = '/';
      }}><${Brand} height=${28} /></button>
      <div class="grow title"><b>${state.name}</b><small><${HereCount} state=${state} onOpen=${() => setHere(true)} /> · Room ${state.code}${host ? ', host' : ''}</small></div>
      ${wide && nav}
      <button class="icon" aria-label=${muted ? 'Unmute' : 'Mute'} onClick=${() => setMuted(toggleMute())}><${Icon} name=${muted ? 'mute' : 'sound'} /></button>
      <button class="icon" aria-label="Menu" onClick=${() => setMenu(true)}><${Icon} name="menu" /></button>
    </header>
    ${tab !== 'main' && html`<${MiniBid} state=${state} players=${players} act=${act} onOpen=${() => setTab('main')} />`}
    </div>
    ${!online && html`<div class="banner" role="alert">Connection lost. Trying to reconnect…</div>`}
    <${VoteBanner} state=${state} act=${act} />

    ${alerts > 0 && tab !== 'trades' && html`<button class="notice" onClick=${() => setTab('trades')}>${alerts === 1 ? 'A trade is' : `${alerts} trades are`} waiting for you. Open</button>`}

    <div class="content">
      ${tab === 'main' && state.phase === 'lobby' && html`<${Lobby} meta=${meta} room=${room} token=${token} />`}
      ${tab === 'main' && state.phase === 'retention' && html`<${Retention} room=${room} />`}
      ${
        live &&
        html`<div class="livegrid">
        <div class="block">
          <${PlayerStage} state=${state} players=${players} act=${act} />
          ${wide && bidBar}
          <${MyLine} state=${state} players=${players} />
          ${!wide && html`<${TeamStrip} state=${state} players=${players} onPick=${openTeam} />`}
          <${HostBar} state=${state} players=${players} act=${act} onRules=${() => setTab('settings')} onPins=${() => setPins(true)} />
        </div>
        ${
          wide &&
          html`<aside>
          <${TeamStrip} state=${state} players=${players} onPick=${openTeam} />
          ${state.current?.history.length ? html`<section><h3>Bids</h3><${BidTrail} state=${state} /></section>` : ''}
          <${Feed} state=${state} />
        </aside>`
        }
      </div>`
      }
      ${tab === 'main' && state.phase === 'accel_select' && html`<${Unsold} state=${state} players=${players} act=${act} />`}
      ${tab === 'main' && state.phase === 'finished' && html`<${Results} state=${state} players=${players} act=${act} token=${token} onPick=${openTeam} />`}
      ${tab === 'teams' && html`<${Squads} state=${state} players=${players} open=${team} setOpen=${setTeam} />`}
      ${tab === 'players' && html`<${PlayersAdmin} meta=${meta} room=${room} token=${token} />`}
      ${tab === 'trades' && trading && html`<${Trades} state=${state} players=${players} act=${act} />`}
      ${tab === 'xi' && running && html`<div class="page wide"><${XIPicker} state=${state} players=${players} act=${act} teamId=${state.me.teamId} /></div>`}
      ${tab === 'settings' && host && html`<${Settings} room=${room} />`}
    </div>

    ${!wide && html`<footer class="dock">${bidBar}${nav}</footer>`}
    ${tab === 'main' && html`<${Takeover} state=${state} players=${players} />`}

    ${
      menu &&
      html`<${Modal} title="Menu" onClose=${() => setMenu(false)}>
      <div class="menu">
        ${
          host &&
          html`<button onClick=${() => {
            setMenu(false);
            setPins(true);
          }}>Team PINs and invite</button>`
        }
        ${host && running && !state.vote && html`<div class="stack"><${ProposeVotes} state=${state} act=${act} /></div>`}
        <button onClick=${() => exportExcel(token, state.code)}>Download Excel</button>
        <a href="#/screen/${state.code}" target="_blank" rel="noopener">Open the TV view</a>
        <a href="/how-to-play/" target="_blank" rel="noopener">How to play</a>
        ${FEEDBACK_URL && html`<a href=${FEEDBACK_URL} target="_blank" rel="noopener noreferrer">Send feedback</a>`}
        <button onClick=${() => {
          setMenu(false);
          leave();
        }}>Switch team or leave</button>
      </div>
    </${Modal}>`
    }
    ${pins && host && html`<${Pins} meta=${meta} state=${state} onClose=${() => setPins(false)} />`}
    ${here && html`<${Here} state=${state} act=${act} onClose=${() => setHere(false)} />`}
  </div></${SheetBid.Provider}>`;
}

// "8/10 live" in the header: how many teams have the auction on screen. Opens the full list.
function HereCount({ state, onOpen }) {
  const live = state.teams.filter((t) => t.status === 'live').length;
  const best = live ? 'live' : state.teams.some((t) => t.status === 'away') ? 'away' : 'offline';
  return html`<button class="plain herecount" onClick=${onOpen} aria-label="${live} of ${state.teams.length} teams live. Show who is here">
    <${Presence} status=${best} />${live}/${state.teams.length} live</button>`;
}

function Here({ state, act, onClose }) {
  const who = (t) => (t.people?.length ? t.people.map((p) => `${p.name}${p.away ? ' (away)' : ''}`).join(', ') : 'Not here');
  return html`<${Modal} title="Who's here" onClose=${onClose}>
    <div class="stack">
      <p class="hint legend"><span><${Presence} status="live" />Live: auction on screen</span><span><${Presence} status="away" />Away: app in the background or screen off</span><span><${Presence} status="offline" />Offline</span></p>
      <div>${state.teams.map(
        (t) => html`<div key=${t.id} class="prow">
        <${TeamBadge} t=${t} size=${40} /><div class="grow"><b>${t.name}</b><small>${who(t)}</small></div>
        <span class="herestatus"><${Presence} status=${t.status} />${PRESENCE[t.status || 'offline']}</span></div>`,
      )}</div>
      <p class="muted">Host: ${PRESENCE[state.hostHere || 'offline'].toLowerCase()}</p>
      ${
        state.me.host &&
        html`<label class="check"><input type="checkbox" checked=${!!state.settings.dropAlerts}
          onChange=${(e) => act('settings.save', { dropAlerts: e.target.checked })} /> Tell me when a team goes offline, and when it is back</label>`
      }
      <button class="btn main block" onClick=${onClose}>Done</button>
    </div>
  </${Modal}>`;
}

function Pins({ meta, state, onClose }) {
  return html`<${Modal} title="Team PINs" onClose=${onClose}>
    <div class="stack">
      <div>${state.teams.map(
        (t) => html`<div key=${t.id} class="prow">
        <${TeamBadge} t=${t} size=${40} /><div class="grow"><b>${t.name}</b><small>${t.online.length ? `Online: ${t.online.join(', ')}` : 'Not joined yet'}</small></div>
        <b class="code">${t.pin}</b></div>`,
      )}</div>
      <${Invite} meta=${meta} state=${state} />
      <button class="btn main block" onClick=${onClose}>Done</button>
    </div>
  </${Modal}>`;
}

function Feed({ state }) {
  const items = state.log
    .filter((e) => e.type !== 'bid')
    .slice(-10)
    .reverse();
  return html`<section class="feed"><h3>Latest</h3>${items.map((e, i) => html`<p key=${e.at + '' + i} class=${e.type}>${e.text}</p>`)}</section>`;
}

// Every team at a glance: players per role against the minimum, and how many more to buy.
function Summary({ state, players, open, onPick }) {
  const roles = Object.keys(ROLE);
  const { squadMin, squadMax, roleMin, overseasMax } = state.settings;
  return html`<div class="table">
    <table>
      <thead><tr><th>Team</th><th>Players</th>${roles.map((r) => html`<th key=${r}>${r}</th>`)}<th>OS</th><th>Need</th><th>Left</th></tr></thead>
      <tbody>${state.teams.map((t) => {
        const q = players.filter((p) => p.soldTo === t.id);
        const count = (r) => q.filter((p) => p.role === r).length;
        const need = Math.max(
          squadMin - q.length,
          roles.reduce((n, r) => n + Math.max(0, roleMin[r] - count(r)), 0),
          0,
        );
        const os = q.filter((p) => p.overseas).length;
        return html`<tr key=${t.id} class=${t.id === open ? 'on' : ''} onClick=${() => onPick(t.id)}>
          <th><${TeamBadge} t=${t} size=${26} />${t.short}</th>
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

function Squads({ state, players, open, setOpen }) {
  const t = state.teams.find((x) => x.id === open) || state.teams[0];
  const detail = useRef(null);
  const [sheet, setSheet] = useState(null);
  if (!t) return html`<p class="empty">No teams yet.</p>`;
  const q = players.filter((p) => p.soldTo === t.id).sort((a, b) => b.price - a.price);
  const pick = (id) => {
    setOpen(id);
    setTimeout(() => detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  };
  return html`<div class="page wide">
    <section class="cover" ref=${detail} style=${tint(t)} key=${t.id}>
      <${TeamBadge} t=${t} size=${112} on />
      <h2>${t.name}</h2>
      <dl>
        <div><dt>Players</dt><dd>${q.length}<i>/${state.settings.squadMax}</i></dd></div>
        <div><dt>Spent</dt><dd>${money(t.spent)}</dd></div>
        <div><dt>Left</dt><dd>${money(t.left)}</dd></div>
        <div><dt>RTM</dt><dd>${t.rtmLeft}</dd></div>
      </dl>
    </section>
    <div class="tabs">${state.teams.map((x) => html`<button key=${x.id} class="tab ${x.id === t.id ? 'on' : ''}" onClick=${() => setOpen(x.id)}>${x.short}</button>`)}</div>
    ${!q.length && html`<p class="empty">${t.short} have not bought anyone yet.</p>`}
    <div class="roster">${Object.keys(ROLE).map((r) => {
      const list = q.filter((p) => p.role === r);
      return list.length
        ? html`<section key=${r}><h3>${ROLE[r]}s <i>${list.length}</i></h3>
        ${list.map(
          (p) => html`<div key=${p.id} class="prow">
          <${Avatar} p=${p} size=${52} />
          <button class="grow plain" title="Stats for ${p.name}" onClick=${() => setSheet(p)}><b>${p.name}</b><small>${[p.overseas && 'Overseas', p.via === 'retained' ? 'Retained' : p.via === 'rtm' ? 'RTM' : '', p.tradedFrom && `Traded from ${p.tradedFrom}`].filter(Boolean).join(', ')}</small></button>
          <b class="num">${money(p.price)}</b>
        </div>`,
        )}
      </section>`
        : null;
    })}</div>
    <section><h3>All teams</h3><${Summary} state=${state} players=${players} open=${t.id} onPick=${pick} /></section>
    ${sheet && html`<${StatSheet} p=${sheet} onClose=${() => setSheet(null)} />`}
  </div>`;
}

// Same rule as the server (engine.js accelPrice): full base, then 75%, then 50%, rounded to
// 5 lakh below 1 crore and 10 lakh above, never under 20 lakh.
const share = (round) => (round <= 1 ? 1 : round === 2 ? 0.75 : 0.5);
function accelPrice(base, round) {
  const raw = base * share(round);
  return Math.min(base, Math.max(20, Math.round(raw / (raw < 100 ? 5 : 10)) * (raw < 100 ? 5 : 10)));
}

// After every set: each team ticks who it wants back. Picks are private; the round brings back
// everyone that any team picked. Listed in set order so stars are at the top.
function Unsold({ state, players, act }) {
  const a = state.accel || { round: 0, picked: [], mine: null };
  const next = a.round + 1;
  const me = state.teams.find((t) => t.id === state.me.teamId);
  const saved = (a.mine || []).join();
  const [picked, setPicked] = useState(() => new Set(a.mine || []));
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [redo, setRedo] = useState(false);
  useEffect(() => setPicked(new Set(a.mine || [])), [a.round, saved]);
  const flip = (id) =>
    setPicked((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const home = (p) => p.home?.set || p.set;
  const order = new Map(state.sets.map((x, i) => [x.id, i]));
  // Reserves were never in the main auction: they are listed, and come up, after everyone else.
  const late = (p) => p.status === 'withdrawn';
  const back = players
    // Unsold, skipped, never auctioned if the teams voted to start these rounds early, and reserves.
    .filter((p) => p.status === 'unsold' || p.status === 'skipped' || p.status === 'pool' || (p.status === 'withdrawn' && p.reserve))
    .sort(
      (x, y) =>
        late(x) - late(y) ||
        (order.get(home(x)) ?? 1e9) - (order.get(home(y)) ?? 1e9) ||
        (y.home?.base || y.base) - (x.home?.base || x.base) ||
        x.name.localeCompare(y.name),
    );
  const shown = back.filter((p) => (!q || p.name.toLowerCase().includes(q.toLowerCase())) && (!role || p.role === role));
  const groups = Map.groupBy(shown, (p) => (late(p) ? `reserve:${home(p)}` : home(p)));
  const groupName = (key) => {
    const [reserve, set] = key.startsWith('reserve:') ? [true, key.slice(8)] : [false, key];
    const name = state.sets.find((x) => x.id === set)?.name || 'Other';
    return reserve ? `Reserves: ${name}` : name;
  };
  const changed = [...picked].sort().join() !== [...(a.mine || [])].sort().join();
  const pct = Math.round(share(next) * 100);

  return html`<div class="page accel">
    <h1>Accelerated round ${next}</h1>
    <p class="muted">Prices this round: <b>${pct === 100 ? 'full base price' : `${pct}% of base`}</b>, rounded to 5 lakh under ₹1 Cr and 10 lakh above, never under ₹20 L. Rounds can run as many times as you like.</p>
    <div class="picked" aria-label="Teams that have picked">${state.teams.map(
      (t) =>
        html`<span key=${t.id} class="chip ${a.picked.includes(t.id) ? 'done' : ''}">${a.picked.includes(t.id) ? '✓ ' : ''}${t.short}</span>`,
    )}<small>${a.picked.length} of ${state.teams.length} teams have picked</small></div>
    ${
      state.me.host &&
      html`<div class="actions">
      <div class="row">
        <button class="btn main grow" disabled=${!a.total} onClick=${() => act('accel')}>${a.total ? `Start round ${next}, ${a.total} players` : 'Waiting for picks'}</button>
      </div>
      <${ProposeVotes} state=${state} act=${act} />
      ${state.previous && html`<button class="btn small" onClick=${() => setRedo(true)}>Re-auction the last player</button>`}
      ${redo && html`<${Reauction} state=${state} players=${players} act=${act} onClose=${() => setRedo(false)} />`}</div>`
    }
    ${me && html`<p>Tick the players <b>${me.short}</b> want back. Nobody else sees your ticks; the round brings back everyone any team picked.</p>`}
    ${!back.length && html`<p class="empty">Nobody is left to bring back.</p>`}
    ${
      back.length > 0 &&
      html`<div class="row wrap"><input type="search" class="grow" placeholder="Search a player" value=${q} onInput=${(e) => setQ(e.target.value)} />
      <select aria-label="Role" value=${role} onChange=${(e) => setRole(e.target.value)}><option value="">All roles</option>${Object.entries(ROLE).map(([k, v]) => html`<option key=${k} value=${k}>${v}</option>`)}</select></div>`
    }
    ${[...groups].map(
      ([set, list]) => html`<section key=${set}><h3>${groupName(set)} <i class="muted">${list.length}</i></h3>
      ${list.map((p) => {
        const was = p.home?.base || p.base;
        const now = accelPrice(was, next);
        return html`<label key=${p.id} class="prow">
          ${me && html`<input type="checkbox" checked=${picked.has(p.id)} onChange=${() => flip(p.id)} />`}
          <${Avatar} p=${p} />
          <div class="grow"><b>${p.name}</b><${Tags} p=${p}> <${RtmTag} info=${state.rtm?.[p.id]} /></${Tags}></div>
          <div class="right"><b>${money(now)}</b>${now !== was ? html`<small><s>${money(was)}</s></small>` : html`<small>${p.status === 'pool' ? 'not auctioned' : late(p) ? 'reserve' : p.status}</small>`}</div>
        </label>`;
      })}</section>`,
    )}
    ${
      me &&
      back.length > 0 &&
      html`<div class="savebar"><button class="btn main block big" disabled=${!changed && a.mine} onClick=${() => act('accel.pick', { ids: [...picked] })}>
        ${!changed && a.mine ? `Saved: ${picked.size} player${picked.size === 1 ? '' : 's'}` : `Save my picks (${picked.size})`}</button></div>`
    }
  </div>`;
}

function Results({ state, players, act, token, onPick }) {
  const bought = players.filter((p) => p.status === 'sold').sort((a, b) => b.price - a.price);
  const teamOf = (p) => state.teams.find((t) => t.id === p.soldTo);
  const [best, ...rest] = bought.slice(0, 9);
  const rules = useRules();
  const { host, teamId } = state.me;
  // Once the ranking starts every Playing 12 is final, and the ranking shows them instead.
  const picking = !state.verdict;
  return html`<div class="page wide">
    <${Ranking} state=${state} rules=${rules} />
    ${host && html`<${JudgePanel} state=${state} act=${act} rules=${rules} />`}
    ${picking && html`<${AllTwelves} state=${state} players=${players} />`}
    ${picking && teamId && html`<${XIPicker} state=${state} players=${players} act=${act} teamId=${teamId} />`}
    <div class="row between"><h1>Auction complete</h1>
      <div class="row"><button class="btn main" onClick=${() => exportExcel(token, state.code)}>Download Excel report</button>
        ${state.me.host && html`<${Confirm} class="btn" onYes=${() => act('reopen')}>Reopen auction</${Confirm}>`}</div></div>
    ${
      best &&
      html`<section class="cover hero" style=${tint(teamOf(best))}>
      <${Cutout} p=${best} />
      <div><${TeamBadge} t=${teamOf(best)} size=${72} on /><p>Biggest buy</p><h2>${best.name}</h2><strong>${money(best.price)}</strong></div>
    </section>`
    }
    <div class="columns">
      ${
        rest.length > 0 &&
        html`<section><h3>Next biggest</h3>${rest.map(
          (p) => html`<div key=${p.id} class="prow">
        <${Avatar} p=${p} size=${52} /><div class="grow"><b>${p.name}</b><small>${teamOf(p)?.name}</small></div><b class="num">${money(p.price)}</b></div>`,
        )}</section>`
      }
      <section class="rows"><h3>Squads</h3><${TeamStrip} state=${state} players=${players} onPick=${onPick} /></section>
    </div>
  </div>`;
}

// The Excel copy is fetched with the room token in a header, so the token never appears in a URL.
function exportExcel(token, code) {
  download('/api/export', token, `auction-${code}.xlsx`).catch((e) => toast(e.message));
}
