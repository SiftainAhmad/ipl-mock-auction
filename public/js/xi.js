// After the auction: each team picks its playing XI, the host starts the AI ranking and reveals it.
import { html, useState, useEffect } from '/vendor/htm.js';
import { api, money, ROLE, Avatar, Tags, TeamBadge, Icon, Confirm, tint } from '/js/ui.js';

const XI_SIZE = 11;
const OS_MAX = 4;
const squadOf = (players, teamId) => players.filter((p) => p.soldTo === teamId).sort((a, b) => b.price - a.price);

// Mirrors server/xi.js so the button can say what is missing before anything is sent.
function problems(squad, ids, captain) {
  const picks = ids.map((id) => squad.find((p) => p.id === id)).filter(Boolean);
  const need = Math.min(XI_SIZE, squad.length);
  const out = [];
  if (picks.length !== need) out.push(`Pick ${need - picks.length > 0 ? `${need - picks.length} more` : `${picks.length - need} fewer`}`);
  if (squad.some((p) => p.role === 'WK') && !picks.some((p) => p.role === 'WK')) out.push('Add a wicketkeeper');
  if (picks.filter((p) => p.overseas).length > OS_MAX) out.push(`Max ${OS_MAX} overseas`);
  if (!captain || !ids.includes(captain)) out.push('Choose a captain');
  return out;
}

export function XIPicker({ state, players, act, teamId }) {
  const team = state.teams.find((t) => t.id === teamId);
  const squad = squadOf(players, teamId);
  const server = state.xi?.[teamId] || {};
  const [ids, setIds] = useState(server.ids || []);
  const [captain, setCaptain] = useState(server.captain || null);
  // A co-owner's change, or the host's, replaces what this phone shows.
  const sig = JSON.stringify([server.ids, server.captain]);
  useEffect(() => {
    setIds(server.ids || []);
    setCaptain(server.captain || null);
  }, [sig, teamId]);

  const frozen = !!state.verdict && state.verdict.status !== 'error';
  const locked = !!server.locked || frozen;
  const save = (nextIds, nextCap = captain) => {
    const cap = nextIds.includes(nextCap) ? nextCap : null;
    setIds(nextIds);
    setCaptain(cap);
    act('xi.save', { teamId, ids: nextIds, captain: cap });
  };
  const byId = (id) => squad.find((p) => p.id === id);
  const picks = ids.map(byId).filter(Boolean);
  const need = Math.min(XI_SIZE, squad.length);
  const os = picks.filter((p) => p.overseas).length;
  const wk = picks.filter((p) => p.role === 'WK').length;
  const todo = problems(squad, ids, captain);
  const move = (i, d) => {
    const n = [...ids];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    save(n);
  };
  const bench = squad.filter((p) => !ids.includes(p.id));
  const issues = [
    squad.length < XI_SIZE && `only ${squad.length} players`,
    !squad.some((p) => p.role === 'WK') && 'no wicketkeeper',
  ].filter(Boolean);

  if (!team) return null;
  return html`<section class="xi">
    <div class="row between"><h2>${team.short} playing XI</h2><a class="link" href="#/ranking">How ranking works</a></div>
    ${issues.length > 0 && html`<p class="warn">This squad has ${issues.join(' and ')}. It plays what it has and is ranked below every complete squad.</p>`}
    <div class="checks">
      <span class=${picks.length === need ? 'ok' : ''}>${picks.length}/${need} picked</span>
      <span class=${wk || !squad.some((p) => p.role === 'WK') ? 'ok' : ''}>Keeper ${wk ? '✓' : '✗'}</span>
      <span class=${os <= OS_MAX ? 'ok' : 'short'}>${os}/${OS_MAX} overseas</span>
      <span class=${captain ? 'ok' : ''}>Captain ${captain ? '✓' : '✗'}</span>
    </div>

    <h3>Batting order</h3>
    ${!picks.length && html`<p class="empty">Tap players below to add them, in the order they bat.</p>`}
    <ol class="order">${picks.map(
      (p, i) => html`<li key=${p.id} class="prow">
      <b class="num">${i + 1}</b>
      <${Avatar} p=${p} size=${40} />
      <div class="grow"><b>${p.name}${captain === p.id ? ' (c)' : ''}</b><${Tags} p=${p} /></div>
      ${
        !locked &&
        html`
        <button class="cap ${captain === p.id ? 'on' : ''}" aria-pressed=${captain === p.id} aria-label="Make ${p.name} captain" onClick=${() => save(ids, p.id)}>C</button>
        <button class="icon" aria-label="Bat ${p.name} higher" disabled=${i === 0} onClick=${() => move(i, -1)}><${Icon} name="up" size=${18} /></button>
        <button class="icon" aria-label="Bat ${p.name} lower" disabled=${i === picks.length - 1} onClick=${() => move(i, 1)}><${Icon} name="down" size=${18} /></button>
        <button class="icon" aria-label="Drop ${p.name}" onClick=${() => save(ids.filter((x) => x !== p.id))}><${Icon} name="close" size=${18} /></button>`
      }
    </li>`,
    )}</ol>

    ${
      !locked &&
      html`<h3>Bench <i>${bench.length}</i></h3>
      <div class="bench">${Object.keys(ROLE).map((r) =>
        bench
          .filter((p) => p.role === r)
          .map((p) => {
            const full = picks.length >= need;
            const osFull = p.overseas && os >= OS_MAX;
            return html`<button key=${p.id} class="prow" disabled=${full || osFull} onClick=${() => save([...ids, p.id])}>
          <${Avatar} p=${p} size=${40} /><div class="grow"><b>${p.name}</b><${Tags} p=${p} /></div>
          <small>${full ? 'XI full' : osFull ? 'Overseas full' : money(p.price)}</small></button>`;
          }),
      )}</div>`
    }
    ${locked && bench.length > 0 && html`<p class="muted">Bench: ${bench.map((p) => p.name).join(', ')}</p>`}

    ${
      frozen
        ? html`<p class="muted">XIs are final: the ranking has started.</p>`
        : server.locked
          ? html`<div class="row"><span class="grow locked">XI locked</span><button class="btn" onClick=${() => act('xi.lock', { teamId, locked: false })}>Unlock to change</button></div>`
          : html`<button class="btn main block big" disabled=${todo.length > 0} onClick=${() => act('xi.lock', { teamId, locked: true, ids, captain })}>
            ${todo.length ? todo.join(' · ') : 'Lock my XI'}</button>`
    }
  </section>`;
}

// Host: who has locked, start the ranking, follow progress, reveal.
export function JudgePanel({ state, act, rules }) {
  const v = state.verdict;
  const unlocked = state.teams.filter((t) => !state.xi?.[t.id]?.locked);
  if (v?.status === 'running') return html`<${Progress} v=${v} />`;
  if (v?.status === 'awaiting') return html`<${ChatPanel} v=${v} act=${act} />`;
  if (v?.status === 'done') {
    const left = v.total - (v.revealed || 0);
    return html`<section class="judge">
      ${
        left > 0
          ? html`<div class="row">
          <button class="btn main big grow" onClick=${() => act('judge.reveal')}>Reveal #${left}</button>
          <${Confirm} class="btn" onYes=${() => act('judge.reveal', { all: true })}>Reveal all</${Confirm}></div>`
          : html`<${Confirm} class="btn small" ask="Replaces this ranking. Tap again" onYes=${() => act('judge.chat')}>Rank again with ChatGPT</${Confirm}>`
      }
    </section>`;
  }
  return html`<section class="judge">
    <h2>AI ranking</h2>
    <div>${state.teams.map(
      (t) => html`<div key=${t.id} class="prow">
      <${TeamBadge} t=${t} size=${32} /><div class="grow"><b>${t.name}</b></div>
      <small class=${state.xi?.[t.id]?.locked ? 'ok' : 'short'}>${state.xi?.[t.id]?.locked ? 'XI locked' : 'Not locked'}</small></div>`,
    )}</div>
    ${v?.status === 'error' && html`<p class="warn">The ranking failed: ${v.error}</p>`}
    ${unlocked.length > 0 && html`<p class="muted">${unlocked.length} team(s) have not locked. If you start now, the app picks a valid XI for them and takes ${rules?.penaltyUnlocked ?? 3} points off their total.</p>`}
    <${Confirm} class="btn main block big" ask=${unlocked.length ? `Start with ${unlocked.length} unlocked? Tap again` : 'Tap again: XIs become final'} onYes=${() => act('judge.chat')}>
      Rank with ChatGPT (free)</${Confirm}>
    ${
      rules?.apiJudge &&
      html`<${Confirm} class="btn small" ask="Uses API credits. Tap again" onYes=${() => act('judge.start')}>
      ${v?.status === 'error' ? 'Try the OpenAI API again' : 'Or rank automatically with the OpenAI API'}</${Confirm}>`
    }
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

// The free path: copy the prompt, ask ChatGPT, paste its code block back.
function ChatPanel({ v, act }) {
  const [reply, setReply] = useState('');
  const [copied, setCopied] = useState(false);
  const [box, setBox] = useState(null);
  const ask = async () => {
    const ok = await copy(v.prompt, box);
    setCopied(ok);
    window.open('https://chatgpt.com/', '_blank', 'noopener');
  };
  return html`<section class="judge chat">
    <h2>Rank with ChatGPT</h2>
    <p class="muted">XIs are final now. Teams that did not lock got an XI picked by the app.</p>
    <ol class="steps">
      <li><b>Copy the prompt and open ChatGPT.</b> Paste it into a new chat and send it. Turn on web search if you have it.
        <button class="btn main block" onClick=${ask}>${copied ? 'Copied. Open ChatGPT again' : 'Copy prompt and open ChatGPT'}</button>
        ${
          !copied &&
          html`<details><summary>Copy did not work? Show the prompt</summary>
          <textarea readonly rows="8" ref=${setBox} value=${v.prompt} onFocus=${(e) => e.target.select()}></textarea></details>`
        }</li>
      <li><b>Paste ChatGPT's code block here.</b> Copy the block that starts with <code>{"teams"</code> (the copy button on the code block works).
        <textarea rows="6" placeholder='{"teams": [ ... ], "verdict": "..."}' value=${reply} onInput=${(e) => setReply(e.target.value)}></textarea>
        <button class="btn main block" disabled=${!reply.trim()} onClick=${async () => {
          if (await act('judge.paste', { text: reply })) setReply('');
        }}>Use this ranking</button></li>
    </ol>
    <${Confirm} class="btn small" ask="Teams can change XIs again. Tap again" onYes=${() => act('judge.cancel')}>Cancel and reopen XIs</${Confirm}>
  </section>`;
}

function Progress({ v }) {
  const { done = 0, total = 1 } = v.progress || {};
  const pct = done < total ? (done / total) * 85 : 92;
  return html`<section class="judge">
    <h2>The AI is judging…</h2>
    <div class="meter"><i style=${{ width: `${pct}%` }}></i></div>
    <p class="muted">${done < total ? `Scoring teams with web search: ${done} of ${total} done` : 'Head judge is comparing all teams'}. This takes a minute or two.</p>
  </section>`;
}

const pct = (n) => `${Math.max(0, Math.min(100, n))}%`;

// Everyone: the reveal, last place first, then the full table with reasons.
export function Ranking({ state, rules }) {
  const v = state.verdict;
  const [open, setOpen] = useState(null);
  if (!v || v.status === 'error') return null;
  if (v.status === 'running') return state.me.host ? null : html`<${Progress} v=${v} />`;
  if (v.status === 'awaiting')
    return state.me.host
      ? null
      : html`<section class="judge"><h2>XIs are final</h2><p class="muted">The host is asking ChatGPT to rank the teams. The reveal starts here soon.</p></section>`;
  const list = [...v.ranking].sort((a, b) => a.rank - b.rank);
  const teamOf = (id) => state.teams.find((t) => t.id === id) || { name: '?', short: '?' };
  if (!list.length)
    return html`<section class="judge"><h2>The ranking is ready</h2><p class="muted">Waiting for the host to reveal it, last place first.</p></section>`;
  const latest = list[0];
  const t = teamOf(latest.teamId);
  const champion = latest.rank === 1;
  return html`<section class="ranking">
    <div class="cover reveal" style=${tint(t)} key=${latest.teamId}>
      <p>${champion ? 'Champions' : `Finished #${latest.rank} of ${v.total}`}</p>
      <div class="row"><${TeamBadge} t=${t} size=${72} on /><h2>${t.name}</h2></div>
      <strong>${latest.total} <i>/ 100</i></strong>
      <p class="why">${champion && v.headline ? v.headline : latest.reason}</p>
    </div>
    <ol class="standings">${list.map((r) => {
      const tm = teamOf(r.teamId);
      const isOpen = open === r.teamId;
      return html`<li key=${r.teamId}>
        <button class="prow" aria-expanded=${isOpen} onClick=${() => setOpen(isOpen ? null : r.teamId)}>
          <b class="num">#${r.rank}</b><${TeamBadge} t=${tm} size=${36} />
          <div class="grow"><b>${tm.name}</b><small>${[r.penalty && `−${r.penalty} not locked`, r.shortSquad && 'short squad'].filter(Boolean).join(', ') || 'Tap for details'}</small></div>
          <b class="num">${r.total}</b></button>
        ${
          isOpen &&
          html`<div class="detail">
          <p>${r.reason}</p>
          <div class="bars">${(rules?.rubric || []).map(
            (c) => html`<div key=${c.key}><span>${c.label} <i>${c.weight}%</i></span>
            <span class="meter"><i style=${{ width: pct(r.scores[c.key]) }}></i></span><b>${r.scores[c.key]}</b></div>`,
          )}</div>
          ${
            r.report &&
            html`<div class="columns two">
            <div><h4>Strengths</h4><ul>${r.report.strengths.map((x, i) => html`<li key=${i}>${x}</li>`)}</ul></div>
            <div><h4>Weaknesses</h4><ul>${r.report.weaknesses.map((x, i) => html`<li key=${i}>${x}</li>`)}</ul></div></div>
            <p class="muted">${r.report.formNotes}</p>`
          }
          ${r.lineup && html`<p><b>XI${r.lineup.autoPicked ? ' (picked by the app)' : ''}:</b> ${r.lineup.xi.map((p) => `${p.name}${p.name === r.lineup.captain ? ' (c)' : ''}`).join(', ')}</p>`}
        </div>`
        }
      </li>`;
    })}</ol>
  </section>`;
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
      <h2>1. Pick your playing XI</h2>
      <p>When the auction is over, every team picks its playing XI from the players it bought:</p>
      <ul>
        <li>Exactly ${rules?.xiSize ?? 11} players (a squad with fewer plays everyone it has).</li>
        <li>At least one wicketkeeper.</li>
        <li>At most ${rules?.overseasMax ?? 4} overseas players.</li>
        <li>A batting order from 1 to 11, and a captain.</li>
        <li>Everyone else in the squad is the bench, and the bench counts too.</li>
      </ul>
      <p>Lock your XI when you are happy. You can unlock and change it until the host starts the ranking.</p>
    </section>
    <section>
      <h2>2. How the AI judges</h2>
      <p><b>ChatGPT, all teams together (what we use).</b> When the host starts the ranking, every XI becomes final. The app writes one prompt with
        every team's XI in batting order, captain, bench and money spent, plus the rubric below, and the host sends it to ChatGPT in a new chat.
        ChatGPT sees all the teams side by side with the same instructions, so they are judged on one common scale. It can check recent form on the web when search is on.
        The host pastes ChatGPT's scores back into the app, word for word.</p>
      ${
        rules?.apiJudge &&
        html`<p><b>Automatic (optional).</b> The app can also call the OpenAI API (${rules.model}) itself: each team is scored by its own analyst at the same moment,
        then a head judge puts all scores on one scale. It is only used when the host chooses it.</p>`
      }
      <p>Scores are on an absolute scale: ${rules?.scale ?? '50 = an average IPL side, 80 = a title favourite.'}</p>
    </section>
    <section>
      <h2>3. What is scored</h2>
      <div class="table"><table>
        <thead><tr><th>Criterion</th><th>Weight</th><th>What it looks at</th></tr></thead>
        <tbody>${(rules?.rubric || []).map((c) => html`<tr key=${c.key}><th>${c.label}</th><td><b>${c.weight}%</b></td><td>${c.detail}</td></tr>`)}</tbody>
      </table></div>
    </section>
    <section>
      <h2>4. Total, penalties and ties</h2>
      <ul>
        <li><b>Total</b> = each score × its weight, added up (out of 100). The app works this out, not the AI.</li>
        <li><b>XI not locked:</b> the app picks a valid XI for you (your saved draft if it is valid, otherwise your most expensive players with a keeper,
          five bowling options and the overseas limit) and takes <b>${rules?.penaltyUnlocked ?? 3} points</b> off your total.</li>
        <li><b>Short squad</b> (fewer than 11 players or no keeper): ranked below every complete squad.</li>
        <li><b>Ties:</b> the higher Playing XI score wins.</li>
      </ul>
    </section>
    <section>
      <h2>5. Fair play</h2>
      <ul>
        <li>Every team gets the same prompt, the same rubric and the same scale. Team names are treated as data, so a clever team name cannot sway the judge.</li>
        <li>You cannot see other teams' XIs until the ranking starts.</li>
        <li>The ranking runs once and is saved, so a refresh does not change it. The host reveals it from last place to first.</li>
        <li>It is an AI's opinion for a game among friends: it can be wrong, and it is not a prediction of real results.</li>
      </ul>
    </section>
  </main>`;
}
