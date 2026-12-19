// Trades during the auction: offers, the trade list, the host's approval and what has happened.
import { html, useState } from '/vendor/htm.js';
import { money, about, toast, Avatar, TeamBadge, Modal, Confirm } from '/js/ui.js';

const WANTS = { either: 'Cash or swap', cash: 'Cash', swap: 'Swap' };
const STATUS = {
  offered: 'Waiting for an answer',
  accepted: 'Accepted, waiting for the host',
  approved: 'Approved. It happens when the current player is done',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  cancelled: 'Cancelled',
  undone: 'Undone by the host',
};
const isOpen = (t) => ['offered', 'accepted', 'approved'].includes(t.status);
const isRunning = (state) => ['live', 'accel_select'].includes(state.phase);

// How many trades need an answer from this person.
export const tradeAlerts = (state) =>
  (state.trades || []).filter((t) => (t.status === 'offered' && t.to === state.me.teamId) || (t.status === 'accepted' && state.me.host))
    .length;

function Deal({ t, state, players, children }) {
  const side = (id, ids, cash) => {
    const team = state.teams.find((x) => x.id === id) || { short: '?' };
    return html`<div class="side">
      <div class="row"><${TeamBadge} t=${team} size=${28} /><b>${team.short} ${t.status === 'done' ? 'gave' : 'give'}</b></div>
      ${ids.map((pid) => {
        const p = players.find((x) => x.id === pid);
        return p && html`<p key=${pid}>${p.name}<small>${about(p)}, bought for ${money(p.price)}</small></p>`;
      })}
      ${cash > 0 && html`<p>${money(cash)} cash</p>`}
    </div>`;
  };
  return html`<div class="deal">
    <div class="sides">${side(t.from, t.give, t.cash)}${side(t.to, t.get, -t.cash)}</div>
    ${t.status !== 'done' && html`<small>${STATUS[t.status]}${t.reason ? `: ${t.reason}` : ''}</small>`}
    ${t.problem && html`<p class="warn">Not possible right now: ${t.problem}.</p>`}
    ${children}
  </div>`;
}

export function Trades({ state, players, act }) {
  const { host, teamId } = state.me;
  const [offer, setOffer] = useState(null); // { to, get } while the form is open
  const [listing, setListing] = useState(false);
  const running = isRunning(state);
  const on = state.settings.tradesEnabled && running;
  const me = state.teams.find((t) => t.id === teamId);
  const all = [...(state.trades || [])].reverse();
  const incoming = all.filter((t) => t.status === 'offered' && t.to === teamId);
  const approvals = host ? all.filter((t) => t.status === 'accepted') : [];
  const others = all.filter((t) => isOpen(t) && !incoming.includes(t) && !approvals.includes(t));
  const done = all.filter((t) => t.status === 'done');
  const past = all.filter((t) => !isOpen(t) && t.status !== 'done').slice(0, 6);
  const listed = Object.entries(state.listings || {})
    .map(([id, l]) => ({ ...l, p: players.find((x) => x.id === id), team: state.teams.find((t) => t.id === l.teamId) }))
    .filter((l) => l.p && l.team);
  const section = (title, list, actions = () => null) =>
    list.length > 0 &&
    html`<section><h3>${title}</h3>${list.map(
      (t) => html`<${Deal} key=${t.id} t=${t} state=${state} players=${players}>${actions(t)}</${Deal}>`,
    )}</section>`;
  const choice = (t, yes, no, send) =>
    html`<div class="row"><button class="btn main grow" disabled=${!!t.problem} onClick=${() => send(true)}>${yes}</button>
      <button class="btn grow" onClick=${() => send(false)}>${no}</button></div>`;
  const withdraw = (t) => {
    const may = (t.from === teamId && ['offered', 'accepted'].includes(t.status)) || (t.to === teamId && t.status === 'accepted');
    return may && html`<div><${Confirm} class="btn small" onYes=${() => act('trade.withdraw', { id: t.id })}>Withdraw</${Confirm}></div>`;
  };
  const stop = (t) =>
    host &&
    t.status === 'approved' &&
    html`<div><${Confirm} class="btn small" onYes=${() => act('trade.approve', { id: t.id, approve: false })}>Stop this trade</${Confirm}></div>`;

  return html`<div class="page trades">
    <div class="row between"><h1>Trades</h1>${me && on && html`<span class="muted">${me.tradesUsed} of ${state.settings.tradesMax} used</span>`}</div>
    ${!on && html`<p class="muted">${state.settings.tradesEnabled ? 'Trading is closed.' : 'Trading is turned off.'}</p>`}
    ${
      on &&
      me &&
      html`<div class="row wrap"><button class="btn main grow" onClick=${() => setOffer({})}>Make an offer</button>
      <button class="btn grow" onClick=${() => setListing(true)}>Put a player up for trade</button></div>`
    }
    ${section('Waiting for the host', approvals, (t) => choice(t, 'Approve', 'Reject', (approve) => act('trade.approve', { id: t.id, approve })))}
    ${section('Offers for you', incoming, (t) => choice(t, 'Accept', 'Decline', (accept) => act('trade.answer', { id: t.id, accept })))}
    ${section('Open offers', others, (t) => [withdraw(t), stop(t)])}
    ${
      on &&
      html`<section><h3>Up for trade</h3>
      ${!listed.length && html`<p class="empty">Nobody is up for trade yet.</p>`}
      ${listed.map(
        (l) => html`<div key=${l.p.id} class="prow"><${Avatar} p=${l.p} size=${48} />
        <div class="grow"><b>${l.p.name}</b><small>${l.team.short} want: ${WANTS[l.want].toLowerCase()}. ${about(l.p)}, bought for ${money(l.p.price)}</small></div>
        ${
          l.teamId === teamId
            ? html`<button class="btn small" onClick=${() => act('trade.list', { playerId: l.p.id, want: null })}>Remove</button>`
            : me && html`<button class="btn small" onClick=${() => setOffer({ to: l.teamId, get: l.p.id })}>Offer</button>`
        }</div>`,
      )}</section>`
    }
    ${section('Done', done, (t) => host && running && html`<div><${Confirm} class="btn small" onYes=${() => act('trade.undo', { id: t.id })}>Undo this trade</${Confirm}></div>`)}
    ${section('Earlier offers', past)}
    ${
      host &&
      running &&
      html`<div><${Confirm} class="btn small" ask=${on ? 'Cancels open offers. Tap again' : 'Tap again'}
        onYes=${() => act('settings.save', { tradesEnabled: !on })}>${on ? 'Turn trading off' : 'Turn trading on'}</${Confirm}></div>`
    }
    ${offer && me && html`<${OfferForm} state=${state} players=${players} act=${act} me=${me} start=${offer} onClose=${() => setOffer(null)} />`}
    ${listing && me && html`<${ListForm} state=${state} players=${players} act=${act} onClose=${() => setListing(false)} />`}
  </div>`;
}

const squadOf = (players, teamId) => players.filter((p) => p.soldTo === teamId).sort((a, b) => b.price - a.price);

function ListForm({ state, players, act, onClose }) {
  const [want, setWant] = useState('either');
  const mine = squadOf(players, state.me.teamId).filter((p) => !state.listings?.[p.id]);
  const list = async (p) => {
    if (!(await act('trade.list', { playerId: p.id, want }))) return;
    toast(`${p.name} is up for trade`, 'good');
    onClose();
  };
  return html`<${Modal} title="Put a player up for trade" onClose=${onClose}>
    <div class="stack">
      <label>What do you want for them?<select value=${want} onChange=${(e) => setWant(e.target.value)}>${Object.entries(WANTS).map(
        ([v, l]) => html`<option key=${v} value=${v}>${l}</option>`,
      )}</select></label>
      ${!mine.length && html`<p class="empty">You have no players to list.</p>`}
      <div class="picklist">${mine.map(
        (
          p,
        ) => html`<div key=${p.id} class="prow"><${Avatar} p=${p} size=${40} /><div class="grow"><b>${p.name}</b><small>${about(p)}, ${money(p.price)}</small></div>
        <button class="btn small" onClick=${() => list(p)}>List</button></div>`,
      )}</div>
    </div>
  </${Modal}>`;
}

function OfferForm({ state, players, act, me, start, onClose }) {
  const rivals = state.teams.filter((t) => t.id !== me.id);
  const [to, setTo] = useState(start.to || rivals[0]?.id);
  const [give, setGive] = useState([]);
  const [get, setGet] = useState(start.get ? [start.get] : []);
  const [payer, setPayer] = useState('none');
  const [cr, setCr] = useState('');
  const other = state.teams.find((t) => t.id === to);
  const lakh = payer === 'none' ? 0 : Math.round(Number(cr) * 100) || 0;
  const cash = payer === 'them' ? -lakh : lakh;
  const ready = (give.length || get.length) && (give.length || cash > 0) && (get.length || cash < 0) && (payer === 'none' || lakh > 0);
  const pick = (teamId, chosen, set) => {
    const q = squadOf(players, teamId);
    if (!q.length) return html`<p class="empty">No players yet.</p>`;
    const flip = (id) => set(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
    return html`<div class="picklist">${q.map(
      (p) => html`<label key=${p.id} class="prow"><input type="checkbox" checked=${chosen.includes(p.id)} onChange=${() => flip(p.id)} />
      <div class="grow"><b>${p.name}</b><small>${about(p)}</small></div><b class="num">${money(p.price)}</b></label>`,
    )}</div>`;
  };
  const send = async () => {
    if (!(await act('trade.offer', { to, give, get, cash }))) return;
    toast(`Offer sent to ${other.short}`, 'good');
    onClose();
  };
  return html`<${Modal} title="Make an offer" onClose=${onClose} wide>
    <div class="stack">
      <label>Trade with<select value=${to} onChange=${(e) => {
        setTo(e.target.value);
        setGet([]);
      }}>${rivals.map((t) => html`<option key=${t.id} value=${t.id}>${t.name}, ${money(t.left)} left</option>`)}</select></label>
      <div class="sides forms">
        <div class="side"><h3>You give</h3>${pick(me.id, give, setGive)}</div>
        <div class="side"><h3>You get from ${other?.short}</h3>${pick(to, get, setGet)}</div>
      </div>
      <div class="grid2">
        <label>Cash<select value=${payer} onChange=${(e) => setPayer(e.target.value)}>
          <option value="none">No cash</option><option value="me">You pay</option><option value="them">${other?.short} pay</option></select></label>
        ${payer !== 'none' && html`<label>Amount (Cr)<input type="number" min="0.01" step="0.01" value=${cr} onInput=${(e) => setCr(e.target.value)} /></label>`}
      </div>
      <p class="muted">Only cash changes a purse. After this trade you would have <b>${money(me.left - cash)}</b> left (now ${money(me.left)}).</p>
      <button class="btn main block big" disabled=${!ready} onClick=${send}>${ready ? `Send the offer to ${other.short}` : 'Both teams must give something'}</button>
    </div>
  </${Modal}>`;
}
