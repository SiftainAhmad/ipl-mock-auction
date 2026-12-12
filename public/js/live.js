// The auction block: player card, clock, team strip, bid button, RTM and host controls.
import { html, useState, useEffect, useRef } from '/vendor/htm.js';
import { money, ROLE, Avatar, TeamBadge, Confirm, Modal, Icon, useCountdown } from '/js/ui.js';
import { play } from '/js/sound.js';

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
      else if (now.bid && now.bid !== p.bid) { play('bid'); navigator.vibrate?.(30); }
    }
    prev.current = now;
  });
}

function Clock({ state }) {
  const c = state.current;
  const left = useCountdown(state.paused ? null : c?.deadline, state.skew);
  const seconds = state.paused ? (c?.remaining || 0) / 1000 : left;
  const whole = Math.ceil(seconds);
  const total = c.stage !== 'bidding' ? state.settings.rtmSeconds : c.bidder ? state.settings.bidSeconds : state.settings.firstBidSeconds;
  useEffect(() => { if (!state.paused && whole > 0 && whole <= 5) play('tick'); }, [whole]);
  return html`<div class="clock ${whole <= 5 && !state.paused ? 'hot' : ''}" style=${{ '--p': Math.min(1, seconds / total) }}
    role="timer" aria-label="${whole} seconds left"><span>${state.paused ? html`<${Icon} name="pause" size=${18} />` : whole}</span></div>`;
}

export function PlayerStage({ state, players, big }) {
  const c = state.current;
  const p = players.find((x) => x.id === (c ? c.playerId : state.last?.playerId));
  if (!p) {
    return html`<div class="stage waiting"><h2>${state.paused ? 'Paused' : 'Get ready'}</h2><p>Waiting for the next player.</p></div>`;
  }
  const winner = !c && state.teams.find((t) => t.id === state.last.teamId);
  const bidder = c && state.teams.find((t) => t.id === c.bidder);
  return html`<div class="stage" style=${{ '--c': (winner || bidder)?.color || '#f7c948' }} key=${p.id}>
    <div class="playercard">
      <${Avatar} p=${p} size=${big ? 240 : 96} />
      <div class="who">
        <h2>${p.name}</h2>
        <div class="role">${ROLE[p.role]}${p.overseas ? ' · Overseas' : ''}</div>
        <div class="base">Base <b>${money(p.base)}</b></div>
      </div>
      ${c && html`<${Clock} state=${state} />`}
    </div>
    <div class="result">
      ${c ? html`<div class="price" key=${c.bid}>
          <strong>${money(c.bidder ? c.bid : p.base)}</strong>
          ${bidder
            ? html`<div class="row center holder"><${TeamBadge} t=${bidder} size=${28} /><b>${bidder.name}</b></div>`
            : html`<b class="muted">Opening price · no bids yet</b>`}
          ${c.stage !== 'bidding' && html`<small class="rtmnote">Right To Match: ${state.teams.find((t) => t.id === (c.stage === 'rtm_raise' ? c.bidder : c.rtm))?.short} deciding</small>`}
        </div>`
      : state.last.result === 'sold'
        ? html`<div class="stamp sold"><strong>SOLD</strong><span>${winner?.name} · ${money(state.last.price)}${state.last.via === 'rtm' ? ' · RTM' : ''}</span></div>`
        : html`<div class="stamp unsold"><strong>${state.last.result === 'skipped' ? 'SKIPPED' : 'UNSOLD'}</strong></div>`}
    </div>
  </div>`;
}

// One compact cell per team: logo, short name, purse, players bought and overseas.
export function TeamStrip({ state, players }) {
  const dense = state.teams.length > 6; // one line per team so that ten still fit a phone
  return html`<div class="strip ${dense ? 'dense' : ''}">${state.teams.map((t) => {
    const q = players.filter((p) => p.soldTo === t.id);
    return html`<div key=${t.id} class="cell ${state.current?.bidder === t.id ? 'leading' : ''} ${state.me.teamId === t.id ? 'mine' : ''}" style=${{ '--c': t.color }}>
      <${TeamBadge} t=${t} size=${dense ? 20 : 30} />
      ${dense
        ? html`<div class="grow line"><b>${t.short}</b><small title="players bought (overseas)">${q.length} (${q.filter((p) => p.overseas).length} OS)</small><b class="purse">${money(t.left).replace(' ', '')}</b></div>`
        : html`<div class="grow">
            <div class="row between nowrap"><b>${t.short}</b><b class="purse">${money(t.left)}</b></div>
            <small>${q.length} bought · ${q.filter((p) => p.overseas).length} overseas</small>
          </div>`}
    </div>`;
  })}</div>`;
}

export function BidTrail({ state }) {
  const c = state.current;
  if (!c?.history.length) return null;
  return html`<ul class="trail">${c.history.slice(-5).reverse().map((b) => {
    const t = state.teams.find((x) => x.id === b.teamId);
    return html`<li key=${b.at + b.teamId}><i style=${{ background: t?.color }}></i>${t?.name}<b>${money(b.amount)}</b></li>`;
  })}</ul>`;
}

// Does this viewer's team have an RTM decision to make right now?
export const myRtmTurn = (state) => {
  const c = state.current;
  const me = state.me.teamId;
  if (!c || !me || state.paused) return false;
  return ((c.stage === 'rtm_offer' || c.stage === 'rtm_match') && c.rtm === me) || (c.stage === 'rtm_raise' && c.bidder === me);
};

export function BidBar({ state, players, act }) {
  const [busy, setBusy] = useState(false);
  const c = state.current;
  const me = state.teams.find((t) => t.id === state.me.teamId);
  if (!me || state.phase !== 'live') return null;
  const run = async (type, args) => { setBusy(true); await act(type, args); setBusy(false); };
  const name = players.find((p) => p.id === c?.playerId)?.name;

  let body;
  if (!c) body = html`<button class="bid" disabled>Waiting for next player</button>`;
  else if (state.paused) body = html`<button class="bid" disabled>Paused</button>`;
  else if (myRtmTurn(state) && c.stage === 'rtm_offer') {
    body = html`<div class="rtm"><p>Right To Match <b>${name}</b> at <b>${money(c.bid)}</b>?</p><div class="row">
      <button class="btn gold grow" disabled=${busy} onClick=${() => run('rtm.use')}>Use RTM (${me.rtmLeft} left)</button>
      <button class="btn" disabled=${busy} onClick=${() => run('rtm.pass')}>Pass</button></div></div>`;
  } else if (myRtmTurn(state) && c.stage === 'rtm_raise') {
    body = html`<${FinalBid} key=${c.playerId} state=${state} me=${me} run=${run} busy=${busy} />`;
  } else if (myRtmTurn(state)) {
    body = html`<div class="rtm"><p>Match <b>${money(c.bid)}</b> for <b>${name}</b>?</p><div class="row">
      <button class="btn gold grow" disabled=${busy} onClick=${() => run('rtm.match')}>Match and buy</button>
      <button class="btn" disabled=${busy} onClick=${() => run('rtm.pass')}>Let go</button></div></div>`;
  } else if (c.stage !== 'bidding') body = html`<button class="bid" disabled>Right To Match in progress…</button>`;
  else if (c.bidder === me.id) body = html`<button class="bid leading" disabled>You're leading at ${money(c.bid)}</button>`;
  else if (state.blocked) body = html`<button class="bid" disabled>${state.blocked}</button>`;
  else {
    body = html`<button class="bid go" disabled=${busy} style=${{ '--c': me.color }}
      onClick=${() => run('bid', { amount: state.nextBid })}><${TeamBadge} t=${me} size=${34} /><span>BID</span><b>${money(state.nextBid)}</b></button>`;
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
        onInput=${(e) => { const v = Math.round(Number(e.target.value) * 100); if (v >= c.bid) setLakh(v); }} />
      <button class="btn" aria-label="Higher" disabled=${lakh >= me.left} onClick=${() => step(1)}>＋</button>
      <button class="btn gold grow" disabled=${busy} onClick=${() => run('rtm.raise', { amount: lakh })}>
        ${lakh > c.bid ? `Bid ${money(lakh)}` : `Keep ${money(c.bid)}`}</button>
    </div></div>`;
}

export function HostBar({ state, players, act }) {
  const [more, setMore] = useState(false);
  if (!state.me.host || state.phase !== 'live') return null;
  const c = state.current;
  const bids = c?.stage === 'bidding' && c.history.length > 0;
  const undoLabel = bids ? 'Undo bid' : { sale: 'Undo sale', unsold: 'Undo unsold', skip: 'Undo skip' }[state.undo?.type];
  const tool = (icon, label, onClick, disabled) => html`<button class="tool" disabled=${disabled} onClick=${onClick}><${Icon} name=${icon} />${label}</button>`;
  return html`<div class="hostbar">
    ${state.paused ? tool('play', 'Resume', () => act('resume')) : tool('pause', 'Pause', () => act('pause'))}
    ${c
      ? html`<${Confirm} class="tool" ask="Sure?" onYes=${() => act('hammer')}><${Icon} name="gavel" />${c.stage !== 'bidding' ? 'Close RTM' : c.bidder ? 'Sell now' : 'Unsold'}</${Confirm}>`
      : tool('next', 'Next', () => act('next'))}
    ${bids
      ? html`<${Confirm} class="tool" ask="Drop bids?" onYes=${() => act('skip')}><${Icon} name="skip" />Skip</${Confirm}>`
      : tool('skip', 'Skip', () => act('skip'), !c)}
    ${tool('undo', undoLabel || 'Undo', () => act('undo'), !undoLabel)}
    <${SetList} state=${state} players=${players} act=${act} compact=${true} />
    ${tool('menu', 'More', () => setMore(true))}
    ${more && html`<${Modal} title="Host controls" onClose=${() => setMore(false)}>
      <div class="stack">
        <span class="label">Jump to a set (between players)</span>
        <div class="chips wrap">${state.sets.map((x) => html`<button key=${x.id} class="chip" disabled=${!!c}
          onClick=${async () => { if (await act('set', { id: x.id })) setMore(false); }}>${x.name}</button>`)}</div>
        <${Confirm} class="btn danger block" disabled=${!!c} onYes=${() => act('finish')}>Finish the auction</${Confirm}>
      </div>
    </${Modal}>`}
  </div>`;
}

// Who is coming up in this set, and every other set.
export function SetList({ state, players, act, compact }) {
  const [open, setOpen] = useState(false);
  const current = state.sets.find((s) => s.id === state.currentSet);
  const skipped = players.filter((p) => p.status === 'skipped').length;
  return html`
    ${compact
      ? html`<button class="tool" title="${current?.name}: ${state.queueLeft} to come" onClick=${() => setOpen(true)}><${Icon} name="list" />Players</button>`
      : html`<button class="btn block setbtn" onClick=${() => setOpen(true)}><${Icon} name="list" size=${18} />
          <b>${current?.name || 'Sets'}</b> · ${state.queueLeft} to come · view players${skipped ? ` · ${skipped} skipped` : ''}</button>`}
    ${open && html`<${SetModal} state=${state} players=${players} act=${act} onClose=${() => setOpen(false)} />`}`;
}

function SetModal({ state, players, act, onClose }) {
  const [tab, setTab] = useState(state.currentSet || state.sets[0]?.id);
  const inAuction = players.filter((p) => p.status !== 'withdrawn' && p.status !== 'retained');
  const skipped = inAuction.filter((p) => p.status === 'skipped');
  const list = tab === 'skipped' ? skipped : inAuction.filter((p) => p.set === tab).sort((a, b) => b.base - a.base || a.name.localeCompare(b.name));
  const status = (p) => {
    if (p.id === state.current?.playerId) return html`<small class="now">On the block</small>`;
    if (p.status === 'sold') return html`<small class="sold">${state.teams.find((t) => t.id === p.soldTo)?.short} · ${money(p.price)}</small>`;
    return p.status === 'pool' ? null : html`<small class="out">${p.status}</small>`;
  };
  return html`<${Modal} title="Sets and players" onClose=${onClose}>
    <div class="chips">
      ${state.sets.map((s) => {
        const n = inAuction.filter((p) => p.set === s.id).length;
        return n ? html`<button key=${s.id} class="chip ${tab === s.id ? 'on' : ''}" onClick=${() => setTab(s.id)}>${s.name} (${n})</button>` : null;
      })}
      ${skipped.length > 0 && html`<button class="chip ${tab === 'skipped' ? 'on' : ''}" onClick=${() => setTab('skipped')}>Skipped (${skipped.length})</button>`}
    </div>
    <div class="stack tight">
      ${!list.length && html`<p class="empty">No players here.</p>`}
      ${list.map((p) => html`<div key=${p.id} class="prow ${p.status === 'pool' ? '' : 'done'}">
        <${Avatar} p=${p} size=${36} />
        <div class="grow"><b>${p.name}</b><small>${ROLE[p.role]}${p.overseas ? ' · Overseas' : ''}</small></div>
        <div class="right"><b>${money(p.base)}</b>${status(p)}</div>
        ${state.me.host && state.phase === 'live' && p.status === 'skipped' && html`<button class="btn small gold" onClick=${() => act('bringBack', { playerId: p.id })}>Bring back</button>`}
      </div>`)}
    </div>
  </${Modal}>`;
}
