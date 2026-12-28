// The auction block: player card, clock, team strip, bid button, RTM and host controls.
import { html, useState, useEffect, useRef } from '/vendor/htm.js';
import { money, about, Avatar, Cutout, TeamBadge, Confirm, Modal, MoveSet, canMove, useCountdown, useRoll, tint, RtmTag } from '/js/ui.js';
import { play } from '/js/sound.js';
import { useStats, StatLine, StatSheet } from '/js/stats.js';

export function useSounds(state) {
  const prev = useRef(null);
  useEffect(() => {
    const c = state.current;
    const p = prev.current;
    const now = { id: c?.playerId, bid: c?.bid, stage: c?.stage, last: state.last?.at };
    if (p) {
      if (now.last && now.last !== p.last) play(state.last.result === 'sold' ? 'sold' : 'unsold');
      else if (now.id && now.id !== p.id) play('player');
      else if (now.stage !== p.stage && now.stage?.startsWith('rtm')) play('rtm');
      else if (now.bid && now.bid !== p.bid) {
        play('bid');
        navigator.vibrate?.(30);
      }
    }
    prev.current = now;
  });
}

function useClock(state) {
  const c = state.current;
  const left = useCountdown(state.paused ? null : c?.deadline, state.skew);
  const seconds = state.paused ? (c?.remaining || 0) / 1000 : left;
  const whole = Math.ceil(seconds);
  const total = !c
    ? 1
    : c.stage !== 'bidding'
      ? state.settings.rtmSeconds
      : c.bidder
        ? state.settings.bidSeconds
        : state.settings.firstBidSeconds;
  useEffect(() => {
    if (c && !state.paused && whole > 0 && whole <= 5) play('tick');
  }, [whole]);
  return { whole, share: Math.min(1, seconds / total), hot: whole <= 5 && !state.paused };
}

// The gradient behind the player. A new leader's colour sweeps over the previous one.
function Wash({ team }) {
  const layers = useRef([]);
  const id = team?.id || 'none';
  if (layers.current.at(-1)?.id !== id) layers.current = [...layers.current.slice(-1), { id, style: tint(team), n: Math.random() }];
  return html`<div class="wash" aria-hidden="true">${layers.current.map((l) => html`<i key=${l.n} style=${l.style}></i>`)}</div>`;
}

const firstAndLast = (name) => {
  const words = name.trim().split(/\s+/);
  return [words.slice(0, -1).join(' '), words.at(-1)];
};

export function PlayerStage({ state, players, act }) {
  const [sets, setSets] = useState(false);
  const [history, setHistory] = useState(false);
  const [sheet, setSheet] = useState(null);
  const stats = useStats();
  const c = state.current;
  const p = players.find((x) => x.id === (c ? c.playerId : state.last?.playerId));
  const clock = useClock(state);
  const price = useRoll(c ? (c.bidder ? c.bid : p?.base || 0) : state.last?.price || 0, p?.id);
  const set = state.sets.find((s) => s.id === state.currentSet);
  const setLink = html`<button class="setlink" onClick=${() => setSets(true)}>${set?.name || 'Sets'}<span>${state.queueLeft} to come</span></button>`;
  const modals = html`
    ${sets && html`<${SetModal} state=${state} players=${players} act=${act} onClose=${() => setSets(false)} />`}
    ${history && c && html`<${Modal} title="Bids" onClose=${() => setHistory(false)}><${BidTrail} state=${state} all /></${Modal}>`}
    ${sheet && html`<${StatSheet} p=${sheet} onClose=${() => setSheet(null)} />`}`;

  if (!p) {
    return html`<div class="stagewrap"><div class="stage waiting"><${Wash} />${setLink}
      <div class="who"><h2 style=${{ '--n': 8 }}>${state.paused ? 'Paused' : 'Get ready'}</h2><p>The first player is on the way.</p></div></div>${modals}</div>`;
  }
  const team = state.teams.find((t) => t.id === (c ? c.bidder : state.last.teamId));
  const [first, last] = firstAndLast(p.name);
  const rtmTeam = c && c.stage !== 'bidding' && state.teams.find((t) => t.id === (c.stage === 'rtm_raise' ? c.bidder : c.rtm));
  const sold = !c && state.last.result === 'sold';
  const gone = !c && !sold;
  const label = c
    ? rtmTeam
      ? `Right To Match: ${rtmTeam.short} deciding`
      : team
        ? `${team.name} lead`
        : 'Opening price'
    : sold
      ? `Sold to ${team?.name}${state.last.via === 'rtm' ? ' by RTM' : ''}`
      : 'No sale';

  return html`<div class="stagewrap ${gone ? 'gone' : ''}" style=${tint(team)}>
    <div class="stage ${team ? 'led' : ''}">
      <${Wash} team=${team} />
      ${setLink}
      <div class="arrive" key=${p.id}>
        <${Cutout} p=${p} />
        <div class="who">
          ${team && html`<div class="leader" key=${team.id}><${TeamBadge} t=${team} size=${84} on /></div>`}
          ${first && html`<span class="first">${first}</span>`}
          <h2 style=${{ '--n': Math.max(5, last.length) }} aria-label=${p.name}>${last}</h2>
          <p><span>${about(p)}${c?.stage === 'bidding' && html` <${RtmTag} info=${state.rtm?.[p.id]} />`}</span><span>Base ${money(p.base)}</span></p>
          ${c && html`<${StatLine} p=${p} stats=${stats} onOpen=${() => setSheet(p)} />`}
        </div>
      </div>
    </div>
    ${c && html`<div class="drain ${clock.hot ? 'hot' : ''}"><i style=${{ transform: `scaleX(${clock.share})` }}></i></div>`}
    <div class="ledger">
      <button class="price" disabled=${!c?.history.length} onClick=${() => setHistory(true)}>
        <small>${label}${c?.history.length ? html`<u>${c.history.length} ${c.history.length === 1 ? 'bid' : 'bids'}</u>` : ''}</small>
        <strong>${gone ? (state.last.result === 'skipped' ? 'Skipped' : 'Unsold') : money(price)}</strong>
      </button>
      ${
        c &&
        html`<div class="clock ${clock.hot ? 'hot' : ''} ${state.paused ? 'held' : ''}" role="timer" aria-label="${clock.whole} seconds left">
        <b key=${clock.hot ? clock.whole : 'calm'}>${clock.whole}</b><small>${state.paused ? 'Paused' : 'seconds'}</small></div>`
      }
    </div>
    ${modals}
  </div>`;
}

// The sale moment fills the screen, then clears itself. It ignores touches and gives way to the
// next player, so it can never cost anyone a bid.
export function Takeover({ state, players }) {
  const [sale, setSale] = useState(null);
  const seen = useRef(state.last?.at);
  useEffect(() => {
    if (state.last?.at === seen.current) return;
    seen.current = state.last?.at;
    if (state.last?.result === 'sold') setSale(state.last);
  }, [state.last?.at]);
  useEffect(() => {
    if (!sale) return;
    const id = setTimeout(() => setSale(null), 2800);
    return () => clearTimeout(id);
  }, [sale]);
  const p = sale && players.find((x) => x.id === sale.playerId);
  const team = sale && state.teams.find((t) => t.id === sale.teamId);
  if (!p || !team || state.current || state.last?.at !== sale.at) return null;
  return html`<div class="takeover" role="status" style=${tint(team)} key=${sale.at}>
    <i class="band"></i><i class="band"></i>
    <b class="shout" aria-hidden="true">Sold</b>
    <${Cutout} p=${p} />
    <div class="caption"><${TeamBadge} t=${team} size=${72} on />
      <div><span>${p.name} to ${team.name}</span><strong>${money(sale.price)}</strong></div></div>
  </div>`;
}

const crore = (l) => `₹${+(l / 100).toFixed(2)}`;

// Every team's money. Compact cells on a phone, full rows on a laptop or TV.
export function TeamStrip({ state, players, onPick }) {
  return html`<div class="strip" style=${{ '--cols': state.teams.length > 5 ? Math.ceil(state.teams.length / 2) : state.teams.length }}>${state.teams.map(
    (t) => {
      const q = players.filter((p) => p.soldTo === t.id);
      return html`<button key=${t.id} disabled=${!onPick} onClick=${() => onPick?.(t.id)} title="${t.name} squad" style=${tint(t)}
      class="cell ${state.current?.bidder === t.id ? 'leading' : ''} ${state.me.teamId === t.id ? 'mine' : ''}">
      <${TeamBadge} t=${t} size=${36} on=${state.current?.bidder === t.id} />
      <b><${Presence} status=${t.status} />${t.short}</b>
      <small>${q.length} bought, ${q.filter((p) => p.overseas).length} overseas</small>
      <span class="purse">${crore(t.left)}<i> Cr</i></span>
    </button>`;
    },
  )}</div>`;
}

// Live (page on screen), away (connected, in the background) or offline: a dot with its meaning
// for screen readers and on hover.
export const PRESENCE = { live: 'Live', away: 'Away', offline: 'Offline' };
export const Presence = ({ status = 'offline' }) =>
  html`<i class="pres ${status}" role="img" aria-label=${PRESENCE[status]} title=${PRESENCE[status]}></i>`;

// Your own position in one line.
export function MyLine({ state, players }) {
  const t = state.teams.find((x) => x.id === state.me.teamId);
  if (!t) return null;
  const q = players.filter((p) => p.soldTo === t.id);
  return html`<div class="myline"><span><b>${money(t.left)}</b> left</span>
    <span><b>${q.length}</b>/${state.settings.squadMax} players</span>
    <span><b>${q.filter((p) => p.overseas).length}</b>/${state.settings.overseasMax} overseas</span></div>`;
}

export function BidTrail({ state, all }) {
  const c = state.current;
  if (!c?.history.length) return all ? html`<p class="empty">No bids yet.</p>` : null;
  return html`<ol class="trail">${c.history
    .slice(all ? 0 : -5)
    .reverse()
    .map((b) => {
      const t = state.teams.find((x) => x.id === b.teamId);
      return html`<li key=${b.at + b.teamId}>${t && html`<${TeamBadge} t=${t} size=${26} />`}<span>${t?.name}</span><b>${money(b.amount)}</b></li>`;
    })}</ol>`;
}

// Does this viewer's team have an RTM decision to make right now?
export const myRtmTurn = (state) => {
  const c = state.current;
  const me = state.me.teamId;
  if (!c || !me || state.paused) return false;
  return ((c.stage === 'rtm_offer' || c.stage === 'rtm_match') && c.rtm === me) || (c.stage === 'rtm_raise' && c.bidder === me);
};

// A one-line view of the live bid for every tab other than the auction itself, so teams can
// look at squads or upcoming players without missing a bid. Tapping the player opens the auction.
export function MiniBid({ state, players, act, onOpen }) {
  const [busy, setBusy] = useState(false);
  const c = state.current;
  const left = useCountdown(state.paused ? null : c?.deadline, state.skew);
  if (state.phase !== 'live' || !c) return null;
  const p = players.find((x) => x.id === c.playerId);
  const me = state.teams.find((t) => t.id === state.me.teamId);
  const leader = state.teams.find((t) => t.id === c.bidder);
  const bid = async () => {
    setBusy(true);
    await act('bid', { amount: state.nextBid });
    setBusy(false);
  };
  let action = null;
  if (me) {
    if (state.paused) action = html`<span class="minitag">Paused</span>`;
    else if (c.stage !== 'bidding') action = html`<button class="btn small" onClick=${onOpen}>RTM</button>`;
    else if (c.bidder === me.id) action = html`<span class="minitag">You lead</span>`;
    else if (state.blocked) action = html`<span class="minitag" title=${state.blocked}>Can't bid</span>`;
    else
      action = html`<button class="btn small main" disabled=${busy} style=${tint(me)} onClick=${bid}>${busy ? 'Sending…' : `Bid ${money(state.nextBid)}`}</button>`;
  }
  return html`<div class="minibid" role="status">
    <button class="plain miniwho" onClick=${onOpen} aria-label="Open the auction">
      ${p && html`<${Avatar} p=${p} size=${32} />`}
      <span><b>${p?.name}${c.stage === 'bidding' && html` <${RtmTag} info=${state.rtm?.[p?.id]} compact />`}</b><small>${leader ? `${leader.short} ${money(c.bid)}` : `Opens at ${money(p?.base || 0)}`}${state.paused ? '' : ` · ${Math.ceil(left)}s`}</small></span>
    </button>
    ${action}
  </div>`;
}

export function BidBar({ state, players, act }) {
  const [busy, setBusy] = useState(false);
  const c = state.current;
  const me = state.teams.find((t) => t.id === state.me.teamId);
  if (!me || state.phase !== 'live') return null;
  const run = async (type, args) => {
    setBusy(true);
    await act(type, args);
    setBusy(false);
  };
  const name = players.find((p) => p.id === c?.playerId)?.name;

  let body;
  if (!c) body = html`<button class="bid" disabled>Waiting for next player</button>`;
  else if (state.paused) body = html`<button class="bid" disabled>Paused</button>`;
  else if (myRtmTurn(state) && c.stage === 'rtm_offer') {
    body = html`<div class="rtm"><p>Right To Match <b>${name}</b> at <b>${money(c.bid)}</b>?</p><div class="row">
      <button class="btn main grow" disabled=${busy} onClick=${() => run('rtm.use')}>Use RTM, ${me.rtmLeft} left</button>
      <button class="btn" disabled=${busy} onClick=${() => run('rtm.pass')}>Pass</button></div></div>`;
  } else if (myRtmTurn(state) && c.stage === 'rtm_raise') {
    body = html`<${FinalBid} key=${c.playerId} state=${state} me=${me} run=${run} busy=${busy} />`;
  } else if (myRtmTurn(state)) {
    body = html`<div class="rtm"><p>Match <b>${money(c.bid)}</b> for <b>${name}</b>?</p><div class="row">
      <button class="btn main grow" disabled=${busy} onClick=${() => run('rtm.match')}>Match and buy</button>
      <button class="btn" disabled=${busy} onClick=${() => run('rtm.pass')}>Let go</button></div></div>`;
  } else if (c.stage !== 'bidding') body = html`<button class="bid" disabled>Right To Match in progress…</button>`;
  else if (c.bidder === me.id) body = html`<button class="bid leading" disabled>You're leading at ${money(c.bid)}</button>`;
  else if (state.blocked) body = html`<button class="bid" disabled>${state.blocked}</button>`;
  else {
    body = html`<button class="bid go" disabled=${busy} style=${tint(me)}
      onClick=${() => run('bid', { amount: state.nextBid })}><${TeamBadge} t=${me} size=${38} on /><span>${busy ? 'Sending…' : 'Bid'}</span><b>${money(state.nextBid)}</b></button>`;
  }
  return html`<div class="bidbar">${body}</div>`;
}

function FinalBid({ state, me, run, busy }) {
  const c = state.current;
  const [lakh, setLakh] = useState(c.bid);
  const step = (dir) => setLakh((v) => Math.max(c.bid, Math.min(me.left, v + dir * 25)));
  return html`<div class="rtm"><p>RTM was used. Name your <b>one final bid</b> (₹ Cr).</p>
    <div class="row">
      <button class="btn" aria-label="Lower" disabled=${lakh <= c.bid} onClick=${() => step(-1)}>−</button>
      <input type="number" step="0.25" inputmode="decimal" aria-label="Final bid in crore" value=${lakh / 100}
        onInput=${(e) => {
          const v = Math.round(Number(e.target.value) * 100);
          if (v >= c.bid) setLakh(v);
        }} />
      <button class="btn" aria-label="Higher" disabled=${lakh >= me.left} onClick=${() => step(1)}>+</button>
      <button class="btn main grow" disabled=${busy} onClick=${() => run('rtm.raise', { amount: lakh })}>
        ${lakh > c.bid ? `Bid ${money(lakh)}` : `Keep ${money(c.bid)}`}</button>
    </div></div>`;
}

// The host sees the same auction screen as every team. A slim strip keeps the three things
// needed most (pause, next, re-auction); everything else is one tap away in the Host panel.
export function HostBar({ state, players, act, onRules, onPins }) {
  const [panel, setPanel] = useState(false);
  const [redo, setRedo] = useState(false);
  if (!state.me.host || state.phase !== 'live') return null;
  const c = state.current;
  const bids = c?.stage === 'bidding' && c.history.length > 0;
  // Colour follows meaning: go moves the auction on, hold delays, back reverses.
  const tool = (kind, label, onClick, disabled) =>
    html`<button class="tool ${kind}" disabled=${disabled} onClick=${onClick}>${label}</button>`;
  const close = (fn) => () => {
    setPanel(false);
    fn();
  };
  return html`<div class="hostbar" aria-label="Host controls">
    ${state.paused ? tool('go', 'Resume', () => act('resume')) : tool('hold', 'Pause', () => act('pause'))}
    ${tool('go', 'Next', () => act('next'), !!c)}
    ${tool('back', 'Re-auction', () => setRedo(true), !c && !state.previous)}
    ${tool('more', 'Host', () => setPanel(true))}
    ${redo && html`<${Reauction} state=${state} players=${players} act=${act} onClose=${() => setRedo(false)} />`}
    ${
      panel &&
      html`<${Modal} title="Host controls" onClose=${() => setPanel(false)}>
      <div class="stack">
        ${
          c &&
          html`<div class="choice"><b>This player</b><div class="row">
          ${
            !(c.stage === 'bidding' && c.bidder) &&
            html`<${Confirm} class="btn grow" ask="Sure?" onYes=${() => act('hammer')}>${c.stage !== 'bidding' ? 'End RTM now' : 'Mark unsold'}</${Confirm}>`
          }
          <${Confirm} class="btn grow" ask=${bids ? 'Drop bids?' : 'Sure?'} onYes=${() => act('skip')}>Skip</${Confirm}></div></div>`
        }
        <div class="choice"><b>Room</b><div class="row wrap">
          <label class="check grow"><input type="checkbox" checked=${!!state.settings.dropAlerts}
            onChange=${(e) => act('settings.save', { dropAlerts: e.target.checked })} /> Tell me when a team goes offline</label></div><div class="row wrap">
          <button class="btn grow" onClick=${close(onPins)}>Team PINs and invite</button>
          <button class="btn grow" onClick=${close(onRules)}>Rules and settings</button></div></div>
        <${ProposeVotes} state=${state} act=${act} />
      </div>
    </${Modal}>`
    }
  </div>`;
}

// The host asks every team to agree to finish, or to start the accelerated rounds early.
export function ProposeVotes({ state, act }) {
  if (!state.me.host || state.vote) return null;
  const live = state.phase === 'live';
  return html`<div class="choice"><b>Ask every team</b>
    <small>Each team that has joined gets an Agree / Disagree. One "no" cancels it. It happens once no bid is in progress.</small>
    ${live && html`<${Confirm} class="btn block" ask="Ask every team?" onYes=${() => act('vote.propose', { kind: 'accel' })}>Start accelerated rounds now</${Confirm}>`}
    <${Confirm} class="btn danger block" ask="Ask every team?" onYes=${() => act('vote.propose', { kind: 'finish' })}>Finish the auction</${Confirm}>
  </div>`;
}

// A running vote, on every tab: Agree / Disagree for each team, progress for everyone.
export function VoteBanner({ state, act }) {
  const v = state.vote;
  const left = useCountdown(v && !v.passed ? v.at + 120000 : null, state.skew);
  if (!v) return null;
  const me = state.me.teamId;
  const agreed = v.voters.filter((id) => v.votes[id]).length;
  const what =
    v.kind === 'finish'
      ? 'finish the auction now'
      : 'start the accelerated rounds now (players from the sets still to come join the pick list)';
  const waiting = state.teams.filter((t) => v.voters.includes(t.id) && !v.votes[t.id]).map((t) => t.short);
  return html`<div class="votebar" role="alert">
    <p><b>Vote:</b> the host wants to ${what}.</p>
    <p class="muted">${
      v.passed
        ? 'Agreed. It happens as soon as no bid is in progress.'
        : `${agreed} of ${v.voters.length} teams agree${waiting.length ? `. Waiting for ${waiting.join(', ')}` : ''}.`
    }</p>
    ${
      !v.passed &&
      html`<div class="row wrap">
      ${
        me && v.voters.includes(me) && !v.votes[me]
          ? html`<button class="btn main" onClick=${() => act('vote.cast', { agree: true })}>Agree</button>
            <button class="btn" onClick=${() => act('vote.cast', { agree: false })}>Disagree</button>`
          : me && v.votes[me] && html`<span class="muted">You agreed.</span>`
      }
      ${
        state.me.host &&
        html`<button class="btn small" disabled=${left > 0} onClick=${() => act('vote.force')}>${left > 0 ? `Go ahead in ${Math.ceil(left)} s` : 'Go ahead without waiting'}</button>
        <button class="btn small" onClick=${() => act('vote.cancel')}>Withdraw</button>`
      }</div>`
    }
  </div>`;
}

// The host's way out when a bid, RTM or raise went wrong for someone: start the current player
// again, or bring back the one before. Both pause the auction until the host resumes.
export function Reauction({ state, players, act, onClose }) {
  const c = state.current;
  const byId = (id) => players.find((p) => p.id === id);
  const now = c && byId(c.playerId);
  const prev = state.previous && byId(state.previous);
  const last = c?.stage === 'bidding' && c.history.at(-1);
  const lastTeam = last && state.teams.find((t) => t.id === last.teamId);
  const owner = prev && state.teams.find((t) => t.id === prev.soldTo);
  const was = !prev
    ? ''
    : prev.status === 'sold'
      ? `sold to ${owner?.short} for ${money(prev.price)}. The sale is cancelled and ${owner?.short} get the money back${prev.via === 'rtm' ? ' and their RTM card' : ''}.`
      : prev.status === 'unsold'
        ? 'unsold.'
        : 'skipped.';
  const run = async (type) => (await act(type)) && onClose();
  return html`<${Modal} title="Re-auction" onClose=${onClose}>
    <div class="stack">
      <p class="muted">Use this when someone could not bid, use RTM or raise. The auction pauses; press Resume when everyone is ready.</p>
      ${
        now &&
        html`<div class="choice"><b>Start ${now.name} again</b><small>Bids so far are dropped and bidding reopens at ${money(now.base)}.</small>
        <${Confirm} class="btn main block" ask="Restart ${now.name}?" onYes=${() => run('reauction.current')}>Restart ${now.name}</${Confirm}></div>`
      }
      ${
        prev &&
        html`<div class="choice"><b>Bring back ${prev.name}</b><small>Was ${was} Bidding reopens at ${money(prev.base)}${now ? `, and ${now.name} waits to come up next` : ''}.</small>
        <${Confirm} class="btn main block" ask="Bring back ${prev.name}?" onYes=${() => run('reauction.previous')}>Bring back ${prev.name}</${Confirm}></div>`
      }
      ${
        last &&
        html`<div class="choice"><b>Only remove the last bid</b><small>${lastTeam?.short} at ${money(last.amount)}. Bidding carries on.</small>
        <button class="btn block" onClick=${() => run('bid.undo')}>Remove ${lastTeam?.short}'s bid</button></div>`
      }
      ${!now && !prev && html`<p class="empty">Nothing to re-auction yet.</p>`}
    </div>
  </${Modal}>`;
}

// Who is coming up in this set, and every other set.
function SetModal({ state, players, act, onClose }) {
  const [tab, setTab] = useState(state.currentSet || state.sets[0]?.id);
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState(null);
  const inAuction = players.filter((p) => p.status !== 'withdrawn' && p.status !== 'retained');
  const skipped = inAuction.filter((p) => p.status === 'skipped');
  const find = q.trim().toLowerCase();
  // A search looks through every player in the room, retained ones included.
  const list = find
    ? players.filter((p) => p.name.toLowerCase().includes(find)).sort((a, b) => a.name.localeCompare(b.name))
    : tab === 'skipped'
      ? skipped
      : inAuction.filter((p) => p.set === tab).sort((a, b) => b.base - a.base || a.name.localeCompare(b.name));
  const status = (p) => {
    if (p.id === state.current?.playerId) return html`<small class="now">On the block</small>`;
    if (p.status === 'sold' || p.status === 'retained')
      return html`<small class="sold">${state.teams.find((t) => t.id === p.soldTo)?.short}, ${money(p.price)}</small>`;
    if (p.status === 'pool') return find ? html`<small>${state.sets.find((s) => s.id === p.set)?.name}</small>` : null;
    return html`<small class="out">${p.status === 'withdrawn' ? (p.reserve ? 'reserve' : 'not in auction') : p.status}</small>`;
  };
  if (sheet) return html`<${StatSheet} p=${sheet} onClose=${() => setSheet(null)} />`;
  return html`<${Modal} title="Sets and players" onClose=${onClose}>
    <input type="search" class="find" placeholder="Search any player" aria-label="Search any player" value=${q} onInput=${(e) => setQ(e.target.value)} />
    ${
      !find &&
      html`<div class="tabs">
      ${state.sets.map((s) => {
        const n = inAuction.filter((p) => p.set === s.id).length;
        return n
          ? html`<button key=${s.id} class="tab ${tab === s.id ? 'on' : ''}" onClick=${() => setTab(s.id)}>${s.name} <i>${n}</i></button>`
          : null;
      })}
      ${skipped.length > 0 && html`<button class="tab ${tab === 'skipped' ? 'on' : ''}" onClick=${() => setTab('skipped')}>Skipped <i>${skipped.length}</i></button>`}
    </div>`
    }
    <div>
      ${!list.length && html`<p class="empty">${find ? 'No player by that name.' : 'No players here.'}</p>`}
      ${list.map(
        (p) => html`<div key=${p.id} class="prow ${p.status === 'pool' ? '' : 'done'}">
        <${Avatar} p=${p} size=${44} />
        <button class="grow plain" title="Stats for ${p.name}" onClick=${() => setSheet(p)}><b>${p.name}</b><small>${about(p)}</small></button>
        <div class="right"><b>${money(p.base)}</b>${status(p)}${canMove(p, state) && html`<${MoveSet} p=${p} state=${state} act=${act} label="Move" />`}</div>
      </div>`,
      )}
    </div>
  </${Modal}>`;
}
