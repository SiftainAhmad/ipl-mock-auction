// Everything before the first bid: lobby and teams, player list, rules, retention.
import { html, useState, useMemo } from '/vendor/htm.js';
import {
  money,
  ROLE,
  about,
  api,
  toast,
  Avatar,
  Cutout,
  Tags,
  RtmTag,
  TeamBadge,
  Modal,
  Confirm,
  Icon,
  MoveSet,
  canMove,
  tint,
  ListChoice,
} from '/js/ui.js';
import { quickPick } from '/js/pick.js';
import { StatSheet } from '/js/stats.js';

const copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied', 'good');
  } catch {
    toast('Copy it manually');
  }
};

export function Invite({ meta, state }) {
  const base = meta.shareUrl || (meta.local ? '' : location.origin);
  const link = base && `${base}/#/room/${state.code}`;
  const message = [
    `🏏 ${state.name}`,
    link ? `Join: ${link}` : `Room code: ${state.code}`,
    '',
    ...state.teams.map((t) => `${t.name}: PIN ${t.pin}`),
    ...(base ? ['', `New to it? How to play: ${base}/how-to-play/`] : []),
  ].join('\n');
  return html`<section class="invite">
    <h2>Invite friends</h2>
    ${link ? html`<p class="link">${link}</p>` : html`<p class="muted">There is no public link yet. Close the app window and start it with <code>start.bat</code> to get one.</p>`}
    <dl><div><dt>Room code</dt><dd class="code">${state.code}</dd></div><div><dt>Host PIN (keep it to yourself)</dt><dd class="code">${state.hostPin}</dd></div></dl>
    <a class="btn main block whatsapp" href=${`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">Share on WhatsApp</a>
    <button class="btn block" onClick=${() => copy(message)}>Copy invite with team PINs</button>
    ${meta.lan?.length ? html`<small>On the same Wi-Fi: ${meta.lan[0]}</small>` : ''}
    ${
      link &&
      state.hostPin &&
      html`<div class="hostlink">
      <button class="btn block" onClick=${() => copy(`${link}/host/${state.hostPin}`)}>Copy my host link</button>
      <small class="muted">Opens this auction as host on any phone or laptop, even if you forget the PIN. Anyone with it becomes host, so keep it to yourself: send it to your own WhatsApp, not the group.</small>
    </div>`
    }
  </section>`;
}

export function Lobby({ meta, room }) {
  const { state, players, act } = room;
  const { host } = state.me;
  const [editing, setEditing] = useState(null);
  const [pool, setPool] = useState(false);
  const taken = new Set(state.teams.map((t) => t.franchise));
  return html`<div class="page wide lobby">
    <section>
      <h1>Teams <i>${state.teams.length} of 10</i></h1>
      <div>${state.teams.map(
        (t) => html`<div key=${t.id} class="prow team">
        <${TeamBadge} t=${t} size=${56} />
        <div class="grow"><b>${t.name}</b><small>${t.online.length ? html`<span class="online">${t.online.join(', ')} joined</span>` : 'Waiting to join'}</small></div>
        ${host && html`<span class="code">${t.pin}</span><button class="btn small" onClick=${() => setEditing(t)}>Edit</button>`}
      </div>`,
      )}</div>
      ${
        host &&
        state.teams.length < 10 &&
        html`<div><h3>Add a team</h3><div class="row wrap">
        ${meta.franchises
          .filter((f) => !taken.has(f.code))
          .map(
            (f) => html`<button key=${f.code} class="btn" title=${f.name}
          onClick=${() => act('team.add', { franchise: f.code })}><${TeamBadge} t=${f} size=${24} />${f.code}</button>`,
          )}
        <button class="btn" onClick=${() => act('team.add', {})}>Custom team</button>
      </div></div>`
      }
    </section>
    <aside>
      ${host && html`<${Invite} meta=${meta} state=${state} />`}
      <section>
        <h2>${players.filter((p) => p.status === 'pool').length} players, ${money(state.settings.purse)} each</h2>
        ${host && html`<button class="btn block" onClick=${() => setPool(true)}>Choose the players</button>`}
        ${
          host
            ? html`<button class="btn main block big" disabled=${state.teams.length < 2}
              onClick=${() => act(state.settings.retentionEnabled ? 'retention.open' : 'start')}>
              ${state.teams.length < 2 ? 'Add at least 2 teams' : state.settings.retentionEnabled ? 'Open retention' : 'Start auction'}</button>`
            : html`<p class="muted">The auction begins when the host starts it.</p>`
        }
      </section>
    </aside>
    ${pool && html`<${PoolPicker} meta=${meta} state=${state} players=${players} act=${act} onClose=${() => setPool(false)} />`}
    ${editing && html`<${TeamEditor} team=${editing} act=${act} onClose=${() => setEditing(null)} />`}
  </div>`;
}

function TeamEditor({ team, act, onClose }) {
  const [f, setF] = useState({ name: team.name, short: team.short, color: team.color, pin: team.pin, purse: team.purse / 100 });
  const field = (k) => ({ value: f[k], onInput: (e) => setF({ ...f, [k]: e.target.value }) });
  const save = async (e) => {
    e.preventDefault();
    if (await act('team.update', { id: team.id, ...f, purse: Math.round(f.purse * 100) })) onClose();
  };
  return html`<${Modal} title="Edit team" onClose=${onClose}>
    <form class="stack" onSubmit=${save}>
      <label>Name<input ...${field('name')} maxlength="40" /></label>
      <div class="row"><label class="grow">Short<input ...${field('short')} maxlength="5" /></label><label>Colour<input type="color" ...${field('color')} /></label></div>
      <div class="row"><label class="grow">PIN (4-8 digits)<input ...${field('pin')} inputmode="numeric" maxlength="8" /></label>
        <label class="grow">Purse (Cr)<input type="number" step="0.5" ...${field('purse')} /></label></div>
      <button class="btn main block">Save</button>
      <${Confirm} class="btn danger block" onYes=${async () => {
        if (await act('team.remove', { id: team.id })) onClose();
      }}>Remove team</${Confirm}>
    </form>
  </${Modal}>`;
}

// The host's choice of who goes under the hammer.
function PoolPicker({ meta, state, players, act, onClose }) {
  const free = players.filter((p) => !p.soldTo);
  // The ready-made lists, sized for this room's own players.
  const presets = (meta?.presets || []).map((x) => ({
    ...x,
    players: free.filter((p) => !x.sets || x.sets.includes(p.home?.set || p.set)).length,
  }));
  const [mode, setMode] = useState(state.preset || 'custom');
  const preset = presets.find((x) => x.id === mode);
  const usePreset = async () => {
    if (await act('pool.preset', { preset: mode })) {
      toast(`${preset.name}: ${preset.players} players in the auction`, 'good');
      onClose();
    }
  };
  const [picked, setPicked] = useState(() => new Set(free.filter((p) => p.status !== 'withdrawn').map((p) => p.id)));
  const [n, setN] = useState(100);
  const [q, setQ] = useState('');
  const [set, setSet] = useState('');
  const [role, setRole] = useState('');
  const [only, setOnly] = useState(false);
  const [bySet, setBySet] = useState(true);
  const sets = state.sets.map((x) => ({ ...x, ids: free.filter((p) => p.set === x.id).map((p) => p.id) })).filter((x) => x.ids.length);
  const list = free.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q.toLowerCase())) &&
      (!set || p.set === set) &&
      (!role || p.role === role) &&
      (!only || picked.has(p.id)),
  );
  const chosen = free.filter((p) => picked.has(p.id));
  const change = (ids, on) =>
    setPicked((old) => {
      const next = new Set(old);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const save = async () => {
    if (await act('pool.select', { ids: chosen.map((p) => p.id) })) {
      toast(`${chosen.length} players in the auction`, 'good');
      onClose();
    }
  };
  return html`<${Modal} title="Players in this auction" onClose=${onClose} wide>
    ${presets.length > 0 && html`<${ListChoice} presets=${presets} value=${mode} onChange=${setMode} />`}
    ${
      preset &&
      html`<button class="btn main block big savebar" disabled=${state.preset === mode} onClick=${usePreset}>
        ${state.preset === mode ? `In use: ${preset.name}` : `Use ${preset.name}: ${preset.players} players`}</button>`
    }
    ${
      mode === 'custom' &&
      html`<div class="tabs"><button class="tab ${bySet ? 'on' : ''}" aria-pressed=${bySet} onClick=${() => setBySet(true)}>Whole sets</button>
      <button class="tab ${bySet ? '' : 'on'}" aria-pressed=${!bySet} onClick=${() => setBySet(false)}>Single players</button></div>`
    }
    ${
      mode === 'custom' &&
      bySet &&
      html`<div class="stack">
      <div class="row between"><p class="muted">Untick the sets you do not want.</p>
        <button class="btn small" onClick=${() =>
          change(
            free.map((p) => p.id),
            true,
          )}>Tick all</button></div>
      <div class="picklist">${sets.map((x) => {
        const on = x.ids.filter((id) => picked.has(id)).length;
        return html`<label key=${x.id} class="prow">
          <input type="checkbox" checked=${on > 0} indeterminate=${on > 0 && on < x.ids.length} onChange=${() => change(x.ids, on === 0)} />
          <div class="grow"><b>${x.name}</b></div><small>${on === x.ids.length ? `${on} players` : `${on} of ${x.ids.length}`}</small></label>`;
      })}</div>
      <button class="btn main block big savebar" disabled=${!chosen.length} onClick=${save}>Use these ${chosen.length} players</button>
    </div>`
    }
    <div class="stack" style=${{ display: mode !== 'custom' || bySet ? 'none' : '' }}>
      <div class="row"><label class="inline">How many?<input type="number" min="1" max=${free.length} value=${n} onInput=${(e) => setN(e.target.value)} /></label>
        <button class="btn grow" onClick=${() => {
          setPicked(new Set(quickPick(free, Number(n))));
          setOnly(true);
        }}>Quick pick top ${n}</button></div>
      <div class="picksum"><b>${chosen.length} selected</b>${Object.keys(ROLE).map((r) => html`<span key=${r}>${r} ${chosen.filter((p) => p.role === r).length}</span>`)}
        <span>Overseas ${chosen.filter((p) => p.overseas).length}</span></div>
      <input type="search" placeholder="Search a player" value=${q} onInput=${(e) => setQ(e.target.value)} />
      <div class="filters">
        <select aria-label="Set" value=${set} onChange=${(e) => setSet(e.target.value)}><option value="">All sets</option>${state.sets.map((s) => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select>
        <select aria-label="Role" value=${role} onChange=${(e) => setRole(e.target.value)}><option value="">All roles</option>${Object.entries(ROLE).map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}</select>
      </div>
      <div class="row wrap">
        <button class="btn small" onClick=${() =>
          change(
            list.map((p) => p.id),
            true,
          )}>Tick ${list.length} shown</button>
        <button class="btn small" onClick=${() =>
          change(
            list.map((p) => p.id),
            false,
          )}>Untick shown</button>
        <label class="check"><input type="checkbox" checked=${only} onChange=${(e) => setOnly(e.target.checked)} /> Selected only</label>
      </div>
      <div class="picklist">${list.map(
        (p) => html`<label key=${p.id} class="prow">
        <input type="checkbox" checked=${picked.has(p.id)} onChange=${(e) => change([p.id], e.target.checked)} />
        <${Avatar} p=${p} size=${40} />
        <div class="grow"><b>${p.name}</b><small>${about(p)}</small></div><b class="num">${money(p.base)}</b></label>`,
      )}</div>
      <button class="btn main block big savebar" disabled=${!chosen.length} onClick=${save}>Use these ${chosen.length} players</button>
    </div>
  </${Modal}>`;
}

export function PlayersAdmin({ meta, room, token }) {
  const { state, players, act } = room;
  // The host edits players only before the auction starts; after that the list is read-only.
  const host = state.me.host && ['lobby', 'retention'].includes(state.phase);
  const [q, setQ] = useState('');
  // Once the auction runs, the list opens on the set being auctioned ('current' follows it).
  const started = !['lobby', 'retention'].includes(state.phase);
  const [f, setF] = useState({ set: state.phase === 'live' ? 'current' : '', role: '', status: '' });
  const [pool, setPool] = useState(false);
  const [limit, setLimit] = useState(60);
  const [picked, setPicked] = useState(new Set());
  const [edit, setEdit] = useState(null);
  const [manage, setManage] = useState(false);
  const [sheet, setSheet] = useState(null);

  // After the start, players left out of this auction (and retained ones) are hidden unless asked for.
  const inAuction = useMemo(
    () => (started ? players.filter((p) => p.status !== 'withdrawn' && p.status !== 'retained') : players),
    [players, started],
  );
  const setId = f.set === 'current' ? state.currentSet : f.set;
  const onBlock = state.current?.playerId;
  const list = useMemo(() => {
    const out = (f.status ? players : inAuction).filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q.toLowerCase())) &&
        (!setId || p.set === setId) &&
        (!f.role || p.role === f.role) &&
        (!f.status || p.status === f.status),
    );
    if (!started) return out;
    // On the block first, then who is still to come (in our list order, never the hidden draw),
    // then the players already done, greyed out.
    const rank = (p) => (p.id === onBlock ? 0 : p.status === 'pool' ? 1 : 2);
    return out
      .map((p, i) => [p, i])
      .sort(([a, i], [b, j]) => rank(a) - rank(b) || i - j)
      .map(([p]) => p);
  }, [players, inAuction, q, f, setId, onBlock, started]);
  const currentName = state.sets.find((x) => x.id === state.currentSet)?.name;
  const flip = (id) =>
    setPicked((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const select = (k, label, options) => html`<select aria-label=${label} value=${f[k]} onChange=${(e) => {
    setF({ ...f, [k]: e.target.value });
    setLimit(60);
  }}>
    <option value="">${label}</option>${options.map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}</select>`;
  const bulk = async (patch) => {
    if (await act('player.bulk', { ids: [...picked], ...patch })) setPicked(new Set());
  };
  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const r = await api('/api/players/import', { method: 'POST', file, token });
      toast(`${r.added} added, ${r.updated} updated`, 'good');
    } catch (err) {
      toast(err.message);
    }
  };

  return html`<div class="page">
    <div class="row between"><h1>Players <i>${started ? inAuction.length : players.filter((p) => p.status === 'pool').length}</i></h1>
      ${
        host &&
        html`<div class="row">
        <button class="btn main" onClick=${() => setPool(true)}>Choose players</button>
        <button class="btn" onClick=${() => setManage(true)}>Manage</button>
      </div>`
      }</div>
    ${
      !started &&
      html`<p class="muted">${players.filter((p) => p.status === 'pool').length} in the auction${state.preset && state.preset !== 'custom' ? ` (${state.preset === 'top' ? 'Top players' : 'All players'})` : ''}${(() => {
        const n = players.filter((p) => p.status === 'withdrawn' && p.reserve).length;
        return n ? `, ${n} reserves for the accelerated rounds` : '';
      })()}.</p>`
    }
    <input type="search" placeholder="Search a player" value=${q} onInput=${(e) => {
      setQ(e.target.value);
      setLimit(60);
    }} />
    <div class="filters">
      ${select('set', 'All sets', [
        ...(state.phase === 'live' && currentName ? [['current', `Current set: ${currentName}`]] : []),
        ...state.sets.map((s) => [s.id, s.name]),
      ])}
      ${select('role', 'All roles', Object.entries(ROLE))}
      ${select('status', 'Any status', [
        ['pool', 'To be auctioned'],
        ['sold', 'Sold'],
        ['retained', 'Retained'],
        ['unsold', 'Unsold'],
        ['skipped', 'Skipped'],
        ['withdrawn', 'Not in auction'],
      ])}
    </div>
    ${
      host &&
      html`<div class="bulk ${picked.size ? 'active' : ''}">
      ${
        picked.size === 0
          ? html`<button class="link" onClick=${() => setPicked(new Set(list.map((p) => p.id)))}>Select all ${list.length} to change them together</button>`
          : html`<b>${picked.size} selected</b>
        <select aria-label="Move to set" onChange=${(e) => {
          if (e.target.value) bulk({ set: e.target.value });
          e.target.value = '';
        }}>
          <option value="">Move to set…</option>${state.sets.map((s) => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select>
        <select aria-label="Set base price" onChange=${(e) => {
          if (e.target.value) bulk({ base: Number(e.target.value) });
          e.target.value = '';
        }}>
          <option value="">Base price…</option>${[30, 40, 50, 75, 100, 125, 150, 200].map((v) => html`<option key=${v} value=${v}>${money(v)}</option>`)}</select>
        <button class="btn small" onClick=${() => bulk({ status: 'withdrawn' })}>Remove from auction</button>
        <button class="btn small" onClick=${() => bulk({ status: 'pool' })}>Put in auction</button>
        <button class="btn small" onClick=${() => setPicked(new Set())}>Clear</button>`
      }
    </div>`
    }
    ${started && setId && html`<p class="muted">${list.filter((p) => p.status === 'pool' && p.id !== onBlock).length} still to come in this set. The order they come up in stays a surprise.</p>`}
    <div>    ${list.slice(0, limit).map((p) => {
      const owner = state.teams.find((t) => t.id === p.soldTo);
      const done = started && p.status !== 'pool' && p.id !== onBlock;
      return html`<div key=${p.id} class="prow ${p.status === 'withdrawn' ? 'off' : ''} ${done ? 'done' : ''} ${p.id === onBlock ? 'now' : ''}">
        ${host && html`<input type="checkbox" aria-label="Select ${p.name}" checked=${picked.has(p.id)} onChange=${() => flip(p.id)} />`}
        <${Avatar} p=${p} size=${52} />
        ${
          host
            ? html`<button class="grow plain" title="Edit ${p.name}" onClick=${() => setEdit({ ...p })}><b>${p.name}</b><${Tags} p=${p} /></button>`
            : html`<button class="grow plain" title="Stats for ${p.name}" onClick=${() => setSheet(p)}><b>${p.name}</b><${Tags} p=${p}> <${RtmTag} info=${state.rtm?.[p.id]} /></${Tags}></button>`
        }
        <div class="right"><b class="num">${money(owner ? p.price : p.base)}</b>${
          canMove(p, state) && p.status === 'pool'
            ? html`<${MoveSet} p=${p} state=${state} act=${act} />`
            : html`<small>${p.id === onBlock ? 'On the block' : owner ? owner.short : p.status === 'pool' ? state.sets.find((s) => s.id === p.set)?.name : p.status === 'withdrawn' ? (p.reserve ? 'Reserve' : 'Not in auction') : p.status}</small>`
        }</div>
      </div>`;
    })}</div>
    ${list.length > limit && html`<button class="btn block" onClick=${() => setLimit(limit + 100)}>Show ${Math.min(100, list.length - limit)} more</button>`}
    ${
      manage &&
      html`<${Modal} title="Manage players" onClose=${() => setManage(false)}><div class="menu">
      <button onClick=${() => {
        setManage(false);
        setEdit({ name: '', role: 'BAT', base: 30, set: state.sets[0].id, team: '', img: '', overseas: false, capped: true });
      }}>Add a player</button>
      <label tabindex="0">Upload players from Excel<input type="file" accept=".xlsx" hidden onChange=${(e) => {
        setManage(false);
        upload(e);
      }} /></label>
      <a href="/api/template">Download the Excel template</a>
    </div></${Modal}>`
    }
    ${edit && html`<${PlayerEditor} init=${edit} state=${state} act=${act} onClose=${() => setEdit(null)} />`}
    ${sheet && html`<${StatSheet} p=${sheet} onClose=${() => setSheet(null)} />`}
    ${pool && html`<${PoolPicker} meta=${meta} state=${state} players=${players} act=${act} onClose=${() => setPool(false)} />`}
  </div>`;
}

function Choice({ label, value, options, onChange }) {
  return html`<div><span class="label">${label}</span><div class="seg">
    ${options.map(([v, text]) => html`<button type="button" key=${text} class=${value === v ? 'on' : ''} aria-pressed=${value === v} onClick=${() => onChange(v)}>${text}</button>`)}
  </div></div>`;
}

function PlayerEditor({ init, state, act, onClose }) {
  const [p, setP] = useState(init);
  const on = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const { id, name, role, base, set, team, img, overseas, capped } = p;
    if (await act('player.save', { id, name, role, base: Number(base), set, team, img, overseas, capped })) onClose();
  };
  return html`<${Modal} title=${init.id ? 'Edit player' : 'Add player'} onClose=${onClose}>
    <form class="stack" onSubmit=${save}>
      <div class="row"><${Avatar} p=${{ ...p, name: p.name || '?' }} size=${72} />
        <label class="grow">Name<input value=${p.name} onInput=${on('name')} required maxlength="60" /></label></div>
      <div class="row">
        <label class="grow">Role<select value=${p.role} onChange=${on('role')}>${Object.entries(ROLE).map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}</select></label>
        <label class="grow">Base (lakh)<input type="number" min="1" value=${p.base} onInput=${on('base')} /></label>
      </div>
      <div class="row">
        <label class="grow">Set<select value=${p.set} onChange=${on('set')}>${state.sets.map((s) => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select></label>
        <label class="grow">Franchise (for RTM)<input value=${p.team} onInput=${on('team')} placeholder="CSK" maxlength="5" /></label>
      </div>
      <${Choice} label="Player type" value=${p.capped} onChange=${(capped) => setP({ ...p, capped })} options=${[
        [true, 'Capped'],
        [false, 'Uncapped'],
      ]} />
      <${Choice} label="From" value=${p.overseas} onChange=${(overseas) => setP({ ...p, overseas })} options=${[
        [false, 'India'],
        [true, 'Overseas'],
      ]} />
      <label>Photo link<input type="url" value=${p.img} onInput=${on('img')} placeholder="https://…" /></label>
      <button class="btn main block">Save</button>
      ${
        init.id &&
        html`<${Confirm} class="btn danger block" onYes=${async () => {
          if (await act('player.delete', { id: init.id })) onClose();
        }}>Delete player</${Confirm}>`
      }
    </form>
  </${Modal}>`;
}

const toForm = (name, s) => ({
  name,
  purse: s.purse / 100,
  squadMin: s.squadMin,
  squadMax: s.squadMax,
  overseasMax: s.overseasMax,
  ...Object.fromEntries(Object.entries(s.roleMin).map(([r, v]) => [`role_${r}`, v])),
  firstBidSeconds: s.firstBidSeconds,
  bidSeconds: s.bidSeconds,
  rtmSeconds: s.rtmSeconds,
  nextDelay: s.nextDelay,
  autoNext: s.autoNext,
  dropAlerts: !!s.dropAlerts,
  steps: s.increments.map(([to, step]) => ({ to: to === null ? '' : to / 100, step })),
  retentionEnabled: s.retentionEnabled,
  rtmEnabled: s.rtmEnabled,
  maxRetain: s.maxRetain,
  maxRetainCapped: s.maxRetainCapped,
  maxRetainUncapped: s.maxRetainUncapped,
  slabs: s.cappedSlabs.map((v) => v / 100).join(', '),
  uncappedSlab: s.uncappedSlab / 100,
  tradesEnabled: !!s.tradesEnabled,
  tradesMax: s.tradesMax ?? 3,
});

export function Settings({ room }) {
  const { state, act } = room;
  const [f, setF] = useState(() => toForm(state.name, state.settings));
  const num = (k, label, step = 1) =>
    html`<label>${label}<input type="number" step=${step} value=${f[k]} onInput=${(e) => setF({ ...f, [k]: e.target.value })} /></label>`;
  const check = (k, label) =>
    html`<label class="check"><input type="checkbox" checked=${f[k]} onChange=${(e) => setF({ ...f, [k]: e.target.checked })} /> ${label}</label>`;
  const setStep = (i, k, v) => setF({ ...f, steps: f.steps.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const early = ['lobby', 'retention'].includes(state.phase);

  const save = async (e) => {
    e.preventDefault();
    const n = Number;
    const lakh = (v) => Math.round(n(v) * 100);
    const ok = await act('settings.save', {
      ...(early ? { purse: lakh(f.purse) } : {}),
      squadMin: n(f.squadMin),
      squadMax: n(f.squadMax),
      overseasMax: n(f.overseasMax),
      roleMin: { BAT: n(f.role_BAT), BOWL: n(f.role_BOWL), AR: n(f.role_AR), WK: n(f.role_WK) },
      firstBidSeconds: n(f.firstBidSeconds),
      bidSeconds: n(f.bidSeconds),
      rtmSeconds: n(f.rtmSeconds),
      nextDelay: n(f.nextDelay),
      autoNext: f.autoNext,
      dropAlerts: f.dropAlerts,
      increments: f.steps.map((s) => [s.to === '' ? null : lakh(s.to), n(s.step)]),
      retentionEnabled: f.retentionEnabled,
      rtmEnabled: f.rtmEnabled,
      maxRetain: n(f.maxRetain),
      maxRetainCapped: n(f.maxRetainCapped),
      maxRetainUncapped: n(f.maxRetainUncapped),
      cappedSlabs: String(f.slabs)
        .split(',')
        .filter((x) => x.trim())
        .map(lakh),
      uncappedSlab: lakh(f.uncappedSlab),
      tradesEnabled: f.tradesEnabled,
      tradesMax: n(f.tradesMax),
    });
    if (ok && (await act('session.rename', { name: f.name }))) toast('Rules saved', 'good');
  };

  return html`<form class="page" onSubmit=${save}>
    <h1>Rules</h1>
    <p class="muted"><a class="link" href="/how-to-play/#settings" target="_blank" rel="noopener">What each setting does</a></p>
    <div class="sect"><h3>Name</h3><label>Auction name<input value=${f.name} maxlength="60" onInput=${(e) => setF({ ...f, name: e.target.value })} /></label></div>
    <div class="sect"><h3>Money and squads</h3><p class="hint">The app always keeps enough purse for a team to reach the minimum squad.</p><div class="stack"><div class="grid2">
      ${early ? num('purse', 'Purse per team (Cr)', 0.5) : html`<label>Purse per team (Cr)<input disabled value=${f.purse} /></label>`}
      ${num('overseasMax', 'Max overseas')}${num('squadMin', 'Min squad')}${num('squadMax', 'Max squad')}
      ${Object.entries(ROLE).map(([r, l]) => num(`role_${r}`, `Min ${l.toLowerCase()}s`))}
    </div></div></div>
    <div class="sect"><h3>Timer</h3><p class="hint">Every bid resets the clock. Each Right to Match step (use, final raise, match) gets the RTM time.</p><div class="stack"><div class="grid2">
      ${num('firstBidSeconds', 'Seconds for first bid')}${num('bidSeconds', 'Seconds after each bid')}
      ${num('rtmSeconds', 'Seconds for RTM')}${num('nextDelay', 'Break between players (s)')}</div>
      ${check('autoNext', 'Bring the next player automatically')}
      ${check('dropAlerts', 'Tell the host when a team goes offline, and when it is back')}
    </div></div>
    <div class="sect"><h3>Bid steps</h3><p class="hint">How much each bid adds, by price band.</p><div class="stack">
      ${f.steps.map(
        (s, i) => html`<div class="row" key=${i}>
        <label class="grow">Below (Cr)<input type="number" step="0.25" value=${s.to} placeholder="no limit" disabled=${i === f.steps.length - 1} onInput=${(e) => setStep(i, 'to', e.target.value)} /></label>
        <label class="grow">Raise by (lakh)<input type="number" value=${s.step} onInput=${(e) => setStep(i, 'step', e.target.value)} /></label>
      </div>`,
      )}
      <div class="row">
        <button type="button" class="btn small" onClick=${() => setF({ ...f, steps: [{ to: 1, step: 5 }, ...f.steps] })}>Add step</button>
        <button type="button" class="btn small" disabled=${f.steps.length < 2} onClick=${() => setF({ ...f, steps: f.steps.slice(1) })}>Remove first</button>
      </div>
    </div></div>
    <div class="sect"><h3>Retention and RTM</h3><p class="hint">Retentions and RTM cards share one cap: retain 4 of 6 and a team gets 2 RTM cards. Retention prices come out of the purse, in this order.</p><div class="stack">
      ${check('retentionEnabled', 'Retention window before the auction')}
      ${check('rtmEnabled', 'Right To Match during the auction')}
      <div class="grid2">${num('maxRetain', 'Max retained + RTM')}${num('maxRetainCapped', 'Max capped')}${num('maxRetainUncapped', 'Max uncapped')}${num('uncappedSlab', 'Uncapped price (Cr)', 0.25)}</div>
      <label>Capped prices in order (Cr)<input value=${f.slabs} onInput=${(e) => setF({ ...f, slabs: e.target.value })} /></label>
    </div></div>
    <div class="sect"><h3>Trades</h3><p class="hint">Both teams agree, then the host approves each trade.</p><div class="stack">
      ${check('tradesEnabled', 'Teams can trade players during the auction')}
      <div class="grid2">${num('tradesMax', 'Max trades per team')}</div>
    </div></div>
    <button class="btn main block big savebar">Save rules</button>
  </form>`;
}

export function Retention({ room }) {
  const { state, players, act } = room;
  const { host, teamId } = state.me;
  const [open, setOpen] = useState(teamId || state.teams[0]?.id);
  const t = state.teams.find((x) => x.id === open) || state.teams[0];
  const mine = host || t.id === teamId;
  const squad = players.filter((p) => p.team && p.team === t.franchise).sort((a, b) => b.base - a.base || a.name.localeCompare(b.name));
  // Keep the order players were picked in, because it decides their price slab.
  const picked = players
    .filter((p) => p.soldTo === t.id)
    .sort((a, b) => Number(b.capped) - Number(a.capped) || b.price - a.price)
    .map((p) => p.id);
  const toggle = (id) =>
    act('retention.set', { teamId: t.id, ids: picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id] });
  const waiting = state.teams.filter((x) => !x.locked);

  return html`<div class="page wide">
    <div class="tabs">${state.teams.map((x) => html`<button key=${x.id} class="tab ${x.id === t.id ? 'on' : ''}" onClick=${() => setOpen(x.id)}>${x.short}${x.locked ? html` <${Icon} name="check" size=${14} />` : ''}</button>`)}</div>
    <section class="cover" style=${tint(t)} key=${t.id}>
      <${TeamBadge} t=${t} size=${112} on />
      <h2>${t.name}</h2>
      <dl>
        <div><dt>Retained</dt><dd>${picked.length}<i>/${state.settings.maxRetain}</i></dd></div>
        <div><dt>Cost</dt><dd>${money(t.spent)}</dd></div>
        <div><dt>Left</dt><dd>${money(t.left)}</dd></div>
        <div><dt>RTM</dt><dd>${state.settings.rtmEnabled && t.franchise ? state.settings.maxRetain - picked.length : 0}</dd></div>
      </dl>
    </section>
    ${!t.franchise && html`<p class="empty">A custom team has no former squad, so it has nothing to retain.</p>`}
    ${squad.length > 0 && mine && !t.locked && html`<p class="muted">Tap the players ${t.short} will keep, then lock the choice.</p>`}
    <div class="tiles" style=${tint(t)}>${squad.map((p) => {
      const on = picked.includes(p.id);
      return html`<button key=${p.id} class="tile ${on ? 'on' : ''}" aria-pressed=${on} disabled=${!mine || t.locked} onClick=${() => toggle(p.id)}>
        <${Cutout} p=${p} w=${256} />
        <span><b>${p.name}</b><small>${about(p)}</small></span>
        ${on && html`<strong>${money(p.price)}</strong>`}
      </button>`;
    })}</div>
    <div class="actions savebar">
      ${
        mine &&
        html`<button class="btn ${t.locked || host ? '' : 'main'} grow" onClick=${() => act('retention.lock', { teamId: t.id, locked: !t.locked })}>
        ${t.locked ? `Unlock ${t.short}` : `Lock ${t.short}'s choice`}</button>`
      }
      ${host && html`<${Confirm} class="btn main grow" ask=${waiting.length ? `${waiting.length} not locked. Start anyway?` : 'Tap again to start'} onYes=${() => act('start')}>Start the auction</${Confirm}>`}
    </div>
  </div>`;
}
