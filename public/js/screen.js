// Read-only view for a TV or a shared screen.
import { html } from '/vendor/htm.js';
import { money, Brand } from '/js/ui.js';
import { PlayerStage, TeamStrip, BidTrail, useSounds } from '/js/live.js';

export function Screen({ meta, room }) {
  const { state, players } = room;
  useSounds(state);
  const top = players.filter((p) => p.status === 'sold').sort((a, b) => b.price - a.price).slice(0, 5);
  return html`<div class="screen">
    <header><div class="row"><${Brand} height=${56} /><h1>${state.name}</h1></div><span>Room <b class="code">${state.code}</b>${meta.shareUrl ? html` · ${meta.shareUrl}` : ''}</span></header>
    <div class="screengrid">
      <div>
        ${state.phase === 'live'
          ? html`<${PlayerStage} state=${state} players=${players} big=${true} />`
          : html`<div class="stage waiting">
              <h2>${{ lobby: 'Teams are joining', retention: 'Retention window', accel_select: 'Unsold players', finished: 'Auction complete' }[state.phase]}</h2></div>`}
        <${BidTrail} state=${state} />
      </div>
      <aside>
        <${TeamStrip} state=${state} players=${players} />
        ${top.length > 0 && html`<div class="card"><h3>Top buys</h3>${top.map((p) => html`<div key=${p.id} class="row between">
          <span>${p.name} <small class="muted">${state.teams.find((t) => t.id === p.soldTo)?.short}</small></span><b>${money(p.price)}</b></div>`)}</div>`}
      </aside>
    </div>
  </div>`;
}
