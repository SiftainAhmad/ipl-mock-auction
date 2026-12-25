// After the auction: each team picks its Playing 12, the host collects the AI answers and publishes the ranking.
import { html, useState, useEffect } from '/vendor/htm.js';
import { api, money, ROLE, Avatar, Tags, TeamBadge, Icon, Confirm, Modal, tint } from '/js/ui.js';
import { SLOTS, toSlots, placeAt, swap, remove } from '/js/slots.js';

const XI_SIZE = 12;
const OS_MAX = 4;
const squadOf = (players, teamId) => players.filter((p) => p.soldTo === teamId).sort((a, b) => b.price - a.price);

// Mirrors server/xi.js so the button can say what is missing before anything is sent.
function problems(squad, slots, captain) {
  const ids = slots.filter(Boolean);
  const picks = ids.map((id) => squad.find((p) => p.id === id)).filter(Boolean);
  const need = Math.min(XI_SIZE, squad.length);
  const out = [];
  if (picks.length !== need) out.push(`Pick ${need - picks.length > 0 ? `${need - picks.length} more` : `${picks.length - need} fewer`}`);
  if (squad.some((p) => p.role === 'WK') && !picks.some((p) => p.role === 'WK')) out.push('Add a wicketkeeper');
  if (picks.filter((p) => p.overseas).length > OS_MAX) out.push(`Max ${OS_MAX} overseas`);
  if (!captain || !ids.includes(captain)) out.push('Choose a captain');
  return out;
}

// Twelve numbered batting slots, shown from the start. Tap a number to move that player, or a
// bench player to place them; whoever is in the way moves down to the next empty slot.
// A player's photo, with a gold C on the captain.
const face = (p, captain) =>
  html`<span class="capwrap"><${Avatar} p=${p} size=${40} />${captain === p.id && html`<b class="capbadge" aria-label="Captain">C</b>`}</span>`;

export function XIPicker({ state, players, act, teamId }) {
  const team = state.teams.find((t) => t.id === teamId);
  const squad = squadOf(players, teamId);
  const server = state.xi?.[teamId] || {};
  const [slots, setSlots] = useState(toSlots(server.ids));
  const [captain, setCaptain] = useState(server.captain || null);
  const [placing, setPlacing] = useState(null); // the player whose position is being chosen
  // A co-owner's change replaces what this phone shows.
  const sig = JSON.stringify([server.ids, server.captain]);
  useEffect(() => {
    setSlots(toSlots(server.ids));
    setCaptain(server.captain || null);
  }, [sig, teamId]);

  const frozen = !!state.verdict;
  const locked = !!server.locked || frozen;
  const byId = (id) => squad.find((p) => p.id === id);
  // A player who left the squad (a re-auction or a trade) shows as an empty slot.
  const shown = slots.map((id) => (id && byId(id) ? id : null));
  const save = (next, nextCap = captain) => {
    const cap = next.includes(nextCap) ? nextCap : null;
    setSlots(next);
    setCaptain(cap);
    act('xi.save', { teamId, ids: next, captain: cap });
  };
  const picks = shown.filter(Boolean).map(byId);
  const need = Math.min(XI_SIZE, squad.length);
  const os = picks.filter((p) => p.overseas).length;
  const wk = picks.filter((p) => p.role === 'WK').length;
  const todo = problems(squad, shown, captain);
  const bench = squad.filter((p) => !shown.includes(p.id));
  const issues = [
    squad.length < XI_SIZE && `only ${squad.length} players`,
    !squad.some((p) => p.role === 'WK') && 'no wicketkeeper',
  ].filter(Boolean);
  const place = (pos) => {
    save(placeAt(shown, placing.id, pos));
    setPlacing(null);
  };

  if (!team) return null;
  return html`<section class="xi">
    <div class="row between"><h2>${team.short} Playing 12</h2><a class="link" href="#/ranking">How ranking works</a></div>
    ${state.phase === 'finished' && issues.length > 0 && html`<p class="warn">This squad has ${issues.join(' and ')}. It plays what it has and is ranked below every complete squad.</p>`}
    <div class="checks">
      <span class=${picks.length === need ? 'ok' : ''}>${picks.length}/${need} picked</span>
      ${
        squad.some((p) => p.role === 'WK')
          ? html`<span class=${wk ? 'ok' : ''}>Keeper ${wk ? '✓' : '✗'}</span>`
          : html`<span class="short">No keeper in squad</span>`
      }
      <span class=${os <= OS_MAX ? 'ok' : 'short'}>${os}/${OS_MAX} overseas</span>
      <span class=${captain ? 'ok' : ''}>Captain ${captain ? '✓' : '✗'}</span>
    </div>

    ${
      !locked &&
      picks.length > 0 &&
      html`<label class="capsel"><span>Captain</span>
      <select value=${captain || ''} onChange=${(e) => save(shown, e.target.value || null)}>
        <option value="">Choose your captain</option>
        ${picks.map((p) => html`<option key=${p.id} value=${p.id}>${p.name}</option>`)}
      </select></label>`
    }
    <h3>Batting order</h3>
    <ol class="order">${shown.map((id, i) => {
      const p = id && byId(id);
      if (locked)
        return p
          ? html`<li key=${i} class="prow"><b class="num">${i + 1}</b>${face(p, captain)}
        <div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div></li>`
          : null;
      if (!p)
        return html`<li key=${i} class="prow empty"><b class="num">${i + 1}</b><span class="grow muted">Empty${bench.length ? '. Tap a bench player to place them' : ''}</span></li>`;
      return html`<li key=${i} class="prow">
        <button class="num pos" aria-label="Move ${p.name} from position ${i + 1}" onClick=${() => setPlacing(p)}>${i + 1}</button>
        ${face(p, captain)}
        <div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div>
        <button class="icon" aria-label="Bat ${p.name} higher" disabled=${i === 0} onClick=${() => save(swap(shown, i, -1))}><${Icon} name="up" size=${18} /></button>
        <button class="icon" aria-label="Bat ${p.name} lower" disabled=${i === SLOTS - 1} onClick=${() => save(swap(shown, i, 1))}><${Icon} name="down" size=${18} /></button>
        <button class="icon" aria-label="Drop ${p.name}" onClick=${() => save(remove(shown, p.id))}><${Icon} name="close" size=${18} /></button>
      </li>`;
    })}</ol>

    ${
      !locked &&
      html`<h3>Bench <i>${bench.length}</i></h3>
      ${!squad.length && html`<p class="empty">Players you buy appear here. Tap one to give them a batting position.</p>`}
      <div class="bench">${Object.keys(ROLE).map((r) =>
        bench
          .filter((p) => p.role === r)
          .map((p) => {
            const osFull = p.overseas && os >= OS_MAX;
            return html`<button key=${p.id} class="prow" disabled=${osFull} onClick=${() => setPlacing(p)}>
          <${Avatar} p=${p} size=${40} /><div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div>
          <small>${osFull ? 'Overseas full' : money(p.price)}</small></button>`;
          }),
      )}</div>`
    }
    ${locked && bench.length > 0 && html`<p class="muted">Bench: ${bench.map((p) => p.name).join(', ')}</p>`}

    ${
      placing &&
      html`<${Modal} title=${`Bat ${placing.name} at`} onClose=${() => setPlacing(null)}>
      <p class="muted">If the spot is taken, that player and those below move down to the next empty spot.</p>
      <div class="slotgrid">${shown.map((id, i) => {
        const p = id && byId(id);
        return html`<button key=${i} class="slot ${id === placing.id ? 'on' : ''} ${p ? 'taken' : ''}" onClick=${() => place(i)}>
          <b>${i + 1}</b><small>${p ? p.name.split(' ').at(-1) : 'Empty'}</small></button>`;
      })}</div>
    </${Modal}>`
    }

    ${
      frozen
        ? html`<p class="muted">The Playing 12 is final: the ranking has started.</p>`
        : state.phase !== 'finished'
          ? html`<p class="muted">Only your team can see this, host included. Keep changing it as you buy; you lock it once the auction is finished, and every team's 12 is shown when all have locked.</p>`
          : server.locked
            ? html`<div class="row"><span class="grow locked">Playing 12 locked</span><button class="btn" onClick=${() => act('xi.lock', { teamId, locked: false })}>Unlock to change</button></div>`
            : html`<button class="btn main block big" disabled=${todo.length > 0} onClick=${() => act('xi.lock', { teamId, locked: true, ids: shown, captain })}>
            ${todo.length ? todo.join(' · ') : 'Lock my Playing 12'}</button>`
    }
  </section>`;
}

// Once every team has locked (or the ranking starts), anyone can look at every side.
export function AllTwelves({ state, players }) {
  const teams = state.teams.filter((t) => state.xi?.[t.id]?.ids?.some(Boolean));
  const [open, setOpen] = useState(teams[0]?.id);
  if (!state.xiRevealed || !teams.length) return null;
  const t = teams.find((x) => x.id === open) || teams[0];
  const x = state.xi[t.id];
  const byId = (id) => players.find((p) => p.id === id);
  return html`<section class="xi">
    <h2>Every team's Playing 12</h2>
    <p class="muted">All teams have locked. Have a look before the AI ranking comes out.</p>
    <div class="tabs">${teams.map((y) => html`<button key=${y.id} class="tab ${y.id === t.id ? 'on' : ''}" onClick=${() => setOpen(y.id)}>${y.short}</button>`)}</div>
    <ol class="order">${x.ids
      .map(byId)
      .filter(Boolean)
      .map(
        (p, i) => html`<li key=${p.id} class="prow"><b class="num">${i + 1}</b>${face(p, x.captain)}
      <div class="grow"><b>${p.name}${x.captain === p.id ? ' (c)' : ''}</b><${Tags} p=${p} /></div><small>${money(p.price)}</small></li>`,
      )}</ol>
  </section>`;
}

export function JudgePanel({ state, act, rules }) {
  const v = state.verdict;
  if (v?.status === 'awaiting') return html`<${AnswersPanel} v=${v} act=${act} ais=${rules?.ais || []} />`;
  if (v?.status === 'done')
    return html`<section class="judge"><div><${Confirm} class="btn small" ask="Hides the ranking for everyone. Tap again" onYes=${() => act('judge.start')}>Change the AI answers</${Confirm}></div></section>`;
  const unlocked = state.teams.filter((t) => !state.xi?.[t.id]?.locked);
  return html`<section class="judge">
    <h2>AI ranking</h2>
    <div>${state.teams.map(
      (t) => html`<div key=${t.id} class="prow">
      <${TeamBadge} t=${t} size=${32} /><div class="grow"><b>${t.name}</b></div>
      <small class=${state.xi?.[t.id]?.locked ? 'ok' : 'short'}>${state.xi?.[t.id]?.locked ? 'Locked' : 'Not locked'}</small></div>`,
    )}</div>
    ${unlocked.length > 0 && html`<p class="muted">${unlocked.length} team(s) have not locked. If you start now, the app picks a valid Playing 12 for them and takes ${rules?.penaltyUnlocked ?? 3} points off their total.</p>`}
    <${Confirm} class="btn main block big" ask=${unlocked.length ? `Start with ${unlocked.length} unlocked? Tap again` : 'Tap again: every Playing 12 becomes final'} onYes=${() => act('judge.start')}>
      Start the AI ranking</${Confirm}>
  </section>`;
}

// Writes to the clipboard; on a page where that is not allowed, falls back to selecting the text box.
async function copy(text, box) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* fall through */
  }
  box?.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

// One prompt goes to every AI; each answer is pasted back into its own box.
function AnswersPanel({ v, act, ais }) {
  const [copied, setCopied] = useState(false);
  const [box, setBox] = useState(null);
  const copyPrompt = async () => setCopied(await copy(v.prompt, box));
  const missing = ais.filter((a) => !v.answered?.[a.id]);
  const have = ais.length - missing.length;
  const publish = `Publish the ranking from ${have} ${have === 1 ? 'AI' : 'AIs'}`;
  return html`<section class="judge chat">
    <h2>Ask the AIs</h2>
    <p class="muted">Every Playing 12 is final now. Teams that did not lock got one picked by the app. Nobody sees any score until you publish.</p>
    <ol class="steps">
      <li><b>Copy the prompt.</b> Use the same one for all three, each in a new chat. Turn on web search if you have it.
        <button class="btn main block" onClick=${copyPrompt}>${copied ? 'Copied. Copy again' : 'Copy the prompt'}</button>
        <details><summary>Copy did not work? Show the prompt</summary>
          <textarea readonly rows="8" ref=${setBox} value=${v.prompt} onFocus=${(e) => e.target.select()}></textarea></details></li>
      <li><b>Paste each answer back.</b> Use the copy button on the code block in the chat.
        ${ais.map((a) => html`<${Answer} key=${a.id} ai=${a} at=${v.answered?.[a.id]} act=${act} />`)}</li>
      <li><b>Publish.</b> All teams see the full ranking at the same moment.
        ${have > 0 && missing.length > 0 && html`<p class="warn">No answer yet from ${missing.map((a) => a.name).join(' and ')}. You can publish without, and the result will say which AIs were used.</p>`}
        <${Confirm} class="btn main block big" disabled=${!have} ask=${missing.length ? `Publish without ${missing.map((a) => a.name).join(' and ')}? Tap again` : 'Everyone will see it. Tap again'} onYes=${() => act('judge.publish')}>
          ${have ? publish : 'Paste at least one answer first'}</${Confirm}></li>
    </ol>
    <${Confirm} class="btn small" ask="Deletes the answers. Tap again" onYes=${() => act('judge.cancel')}>Cancel and let teams change their 12</${Confirm}>
  </section>`;
}

function Answer({ ai, at, act }) {
  const [reply, setReply] = useState('');
  const [replacing, setReplacing] = useState(false);
  const save = async () => {
    if (!(await act('judge.paste', { ai: ai.id, text: reply }))) return;
    setReply('');
    setReplacing(false);
  };
  return html`<div class="answer">
    <div class="row between"><b>${ai.name}</b>
      ${
        at
          ? html`<span class="row"><span class="ok">Answer saved ✓</span>
            <button class="btn small" onClick=${() => setReplacing(!replacing)}>${replacing ? 'Keep it' : 'Replace'}</button>
            <${Confirm} class="btn small" ask="Tap again" onYes=${() => act('judge.remove', { ai: ai.id })}>Remove</${Confirm}></span>`
          : html`<a class="btn small" href=${ai.url} target="_blank" rel="noopener">Open ${ai.name}</a>`
      }</div>
    ${
      (!at || replacing) &&
      html`<textarea rows="4" aria-label="${ai.name}'s answer" placeholder='{"teams": [ ... ], "verdict": "..."}' value=${reply} onInput=${(e) => setReply(e.target.value)}></textarea>
      <button class="btn block" disabled=${!reply.trim()} onClick=${save}>Save ${ai.name}'s answer</button>`
    }
  </div>`;
}

const pct = (n) => `${Math.max(0, Math.min(100, n))}%`;

// Everyone: the winner, every team with its details, and the best team at each part of the game.
export function Ranking({ state, rules }) {
  const v = state.verdict;
  const [open, setOpen] = useState(state.me.teamId);
  if (!v) return null;
  if (v.status !== 'done')
    return state.me.host
      ? null
      : html`<section class="judge"><h2>Every Playing 12 is final</h2><p class="muted">The host is asking the AIs to rank the teams. The full result appears here for everyone at once.</p></section>`;
  const list = [...v.ranking].sort((a, b) => a.rank - b.rank);
  if (!list.length) return null;
  const teamOf = (id) => state.teams.find((t) => t.id === id) || { name: '?', short: '?' };
  const aiName = (id) => rules?.ais?.find((a) => a.id === id)?.name || id;
  const used = (list[0].byAI || []).map((x) => aiName(x.ai));
  const t = teamOf(list[0].teamId);
  return html`<section class="ranking">
    <div class="cover reveal" style=${tint(t)}>
      <p class="winner">🏆 Winner</p>
      <div class="row"><${TeamBadge} t=${t} size=${72} on /><h2>${t.name}</h2></div>
      <strong>${list[0].total} <i>/ 100</i></strong>
      ${v.headlines.slice(0, 1).map((h) => html`<p class="why">${h.text}</p>`)}
      <p class="madewith">Made with Auction Room · auction.siftainahmad.com</p>
    </div>
    ${used.length > 0 && html`<p class="muted">${used.length > 1 ? `Average of ${used.join(', ')}.` : `Scored by ${used[0]} only.`} Open a team to see why it got its score.</p>`}
    <ol class="standings">${list.map((r) => {
      const tm = teamOf(r.teamId);
      const isOpen = open === r.teamId;
      const notes = [
        ...(r.byAI?.length > 1 ? r.byAI.map((x) => `${aiName(x.ai)} ${x.total}`) : []),
        r.penalty && `−${r.penalty} not locked`,
        r.shortSquad && 'short squad',
      ].filter(Boolean);
      return html`<li key=${r.teamId}>
        <button class="prow" aria-expanded=${isOpen} onClick=${() => setOpen(isOpen ? null : r.teamId)}>
          <b class="num">#${r.rank}</b><${TeamBadge} t=${tm} size=${36} />
          <div class="grow"><b>${tm.name}</b><small>${notes.join(' · ') || 'Tap for details'}</small></div>
          <b class="num">${r.total}</b></button>
        ${isOpen && html`<${TeamDetail} r=${r} rubric=${rules?.rubric || []} aiName=${aiName} />`}
      </li>`;
    })}</ol>
    ${list[0].parts && html`<${BestAt} list=${list} rubric=${rules?.rubric || []} teamOf=${teamOf} />`}
  </section>`;
}

// One team's scores: the average, or what a single AI said and why.
function TeamDetail({ r, rubric, aiName }) {
  const [tab, setTab] = useState('avg');
  const ais = r.byAI || [];
  const one = ais.find((x) => x.ai === tab) || (ais.length === 1 ? ais[0] : null);
  const shown = one || r;
  return html`<div class="detail">
    ${
      ais.length > 1 &&
      html`<div class="tabs">${[['avg', 'Average'], ...ais.map((x) => [x.ai, aiName(x.ai)])].map(
        ([id, name]) =>
          html`<button key=${id} class="tab ${tab === id ? 'on' : ''}" aria-pressed=${tab === id} onClick=${() => setTab(id)}>${name}</button>`,
      )}</div>`
    }
    ${one ? html`<p>${one.reason}</p>` : ais.length ? ais.map((x) => html`<p key=${x.ai}><b>${aiName(x.ai)}:</b> ${x.reason}</p>`) : html`<p>${r.reason}</p>`}
    ${
      shown.parts &&
      rubric.map(
        (c) => html`<div key=${c.key} class="section">
        <div class="bars"><div><span><b>${c.label}</b> <i>${c.weight}%</i></span>
          <span class="meter"><i style=${{ width: pct(shown.sections[c.key]) }}></i></span><b>${shown.sections[c.key]}</b></div></div>
        <ul class="parts">${c.parts.map((p) => {
          const x = shown.parts[p.key];
          return html`<li key=${p.key}><b class="num">${x.score}</b><div><span>${p.label}</span>
            ${x.players.length > 0 && html`<strong>${x.players.join(', ')}</strong>`}${x.why && html`<small>${x.why}</small>`}</div></li>`;
        })}</ul>
      </div>`,
      )
    }
    ${r.lineup && html`<p><b>Played${r.lineup.autoPicked ? ' (picked by the app)' : ''}:</b> ${r.lineup.xi.map((p) => `${p.name}${p.name === r.lineup.captain ? ' (c)' : ''}`).join(', ')}</p>`}
  </div>`;
}

// Which team is best at each part, and the players behind it. A tie names every team.
function BestAt({ list, rubric, teamOf }) {
  return html`<h3>Best at each part</h3>
    <ul class="parts best">${rubric
      .flatMap((c) => c.parts)
      .map((p) => {
        const top = Math.max(...list.map((r) => r.parts[p.key].score));
        const best = list.filter((r) => r.parts[p.key].score === top);
        return html`<li key=${p.key}><b class="num">${top}</b><div><span>${p.label}: ${best.map((r) => teamOf(r.teamId).short).join(', ')}</span>
          ${best.length === 1 && best[0].parts[p.key].players.length > 0 && html`<strong>${best[0].parts[p.key].players.join(', ')}</strong>`}</div></li>`;
      })}</ul>`;
}

export function useRules() {
  const [rules, setRules] = useState(null);
  useEffect(() => {
    api('/api/ranking-rules')
      .then(setRules)
      .catch(() => {});
  }, []);
  return rules;
}

// Public page: anyone can read how the winner is decided.
export function RulesPage() {
  const rules = useRules();
  return html`<main class="home rules">
    <header class="top"><a class="btn small" href="#/">Home</a></header>
    <h1>How the ranking works</h1>
    <section>
      <h2>1. Pick your Playing 12</h2>
      <p>When the auction is over, every team picks its Playing 12 from the players it bought. All twelve count equally:</p>
      <ul>
        <li>Exactly ${rules?.xiSize ?? 12} players (a squad with fewer plays everyone it has).</li>
        <li>At least one wicketkeeper.</li>
        <li>At most ${rules?.overseasMax ?? 4} overseas players.</li>
        <li>A batting order from 1 to 12, and a captain.</li>
        <li>Everyone else in the squad is the bench, and the bench counts too.</li>
      </ul>
      <p>Lock your Playing 12 when you are happy. You can unlock and change it until the host starts the ranking.</p>
    </section>
    <section>
      <h2>2. How the AIs judge</h2>
      <p>When the host starts the ranking, every Playing 12 becomes final. The app writes one prompt with every team's players in batting order,
        captain and bench, plus the rubric below. The host gives that same prompt to ChatGPT, Claude and Gemini, and pastes their answers back, word for word.</p>
      <p>Each AI sees all the teams side by side. For every part it gives a score, names the players who decided it, and says why.
        Your final score is the <b>average of the AIs</b>. If one could not be used, the result says which ones were.</p>
      <p>Scores are on an absolute scale: ${rules?.scale ?? '50 = an average IPL side, 80 = a title favourite.'}</p>
    </section>
    <section>
      <h2>3. What is scored</h2>
      <p>A section's score is the average of its parts.</p>
      <div class="table"><table>
        <thead><tr><th>Section</th><th>Weight</th><th>Parts</th></tr></thead>
        <tbody>${(rules?.rubric || []).map((c) => html`<tr key=${c.key}><th>${c.label}</th><td><b>${c.weight}%</b></td><td>${c.parts.map((p) => html`<p key=${p.key}><b>${p.label}:</b> ${p.detail}</p>`)}</td></tr>`)}</tbody>
      </table></div>
    </section>
    <section>
      <h2>4. Total, penalties and ties</h2>
      <ul>
        <li><b>Total</b> = each section × its weight, added up (out of 100). The app works this out, not the AIs.</li>
        <li><b>Not locked:</b> the app picks a valid Playing 12 for you (your saved draft if it is valid, otherwise your most expensive players with a keeper,
          five bowling options and the overseas limit) and takes <b>${rules?.penaltyUnlocked ?? 3} points</b> off your total.</li>
        <li><b>Short squad</b> (fewer than 12 players or no keeper): ranked below every complete squad.</li>
        <li><b>Ties:</b> the better Playing 12 wins, without counting bench and form.</li>
      </ul>
    </section>
    <section>
      <h2>5. Fair play</h2>
      <ul>
        <li>Every team gets the same prompt, the same rubric and the same scale. Team names are treated as data, so a clever team name cannot sway the judge.</li>
        <li>What a player cost is not shown to the AIs: only cricket counts.</li>
        <li>You cannot see other teams' Playing 12 until the ranking starts.</li>
        <li>The result is published to everyone at once, and the host does not see the scores in the app before that.</li>
        <li>It is the opinion of AIs for a game among friends: it can be wrong, and it is not a prediction of real results.</li>
      </ul>
    </section>
  </main>`;
}
