// Read-only view for a TV or a shared screen.
import { html } from '/vendor/htm.js';
import { money, Brand } from '/js/ui.js';
import { PlayerStage, Takeover, TeamStrip, BidTrail, useSounds } from '/js/live.js';
import { Ranking, useRules } from '/js/xi.js';

export function Screen({ meta, room }) {
  const { state, players } = room;
  useSounds(state);
  const rules = useRules();
  const ranked = state.phase === 'finished' && state.verdict && state.verdict.status !== 'error';
  const top = players
    .filter((p) => p.status === 'sold')
    .sort((a, b) => b.price - a.price)
    .slice(0, 5);
  const title = { lobby: 'Teams are joining', retention: 'Retention', accel_select: 'Unsold round', finished: 'Auction complete' }[
    state.phase
  ];
  return html`<div class="screen">
    <header class="top"><a class="brandbox" href="#/room/${state.code}" aria-label="Back to the auction"><${Brand} height=${38} /></a><h1 class="grow">${state.name}</h1>
      ${meta.shareUrl && html`<span class="muted">${meta.shareUrl.replace('https://', '')}</span>`}<span>Room <b class="code">${state.code}</b></span>
      <a class="btn small" href="#/room/${state.code}">Exit TV view</a></header>
    <main>
      ${
        state.phase === 'live'
          ? html`<${PlayerStage} state=${state} players=${players} act=${() => {}} />`
          : ranked
            ? html`<div class="page wide"><${Ranking} state=${state} rules=${rules} /></div>`
            : html`<div class="stagewrap"><div class="stage waiting"><div class="wash"><i></i></div><div class="who"><h2 style=${{ '--n': title.length }}>${title}</h2></div></div></div>`
      }
    </main>
    <aside>
      <${TeamStrip} state=${state} players=${players} />
      ${
        state.current?.history.length
          ? html`<section><h3>Bids</h3><${BidTrail} state=${state} /></section>`
          : top.length > 0 &&
            html`<section><h3>Top buys</h3><ol class="trail">${top.map(
              (p) => html`<li key=${p.id}>
            <span>${p.name}</span><small>${state.teams.find((t) => t.id === p.soldTo)?.short}</small><b>${money(p.price)}</b></li>`,
            )}</ol></section>`
      }
    </aside>
    <${Takeover} state=${state} players=${players} />
  </div>`;
}
