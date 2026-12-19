import ExcelJS from 'exceljs';
import { randomUUID } from 'node:crypto';
import { squadOf, spent, remaining, RuleError, ROLES, newCode } from './engine.js';
import { AIS, RUBRIC } from './judge.js';
import { describe } from './trades.js';

const cr = (l) => +(l / 100).toFixed(2);
const CHUNK = 30000; // Excel cells hold at most 32767 characters

function sheet(wb, name, columns, rows) {
  const ws = wb.addWorksheet(name);
  ws.columns = columns.map(([header, width]) => ({ header, width }));
  ws.addRows(rows);
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A5B' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  return ws;
}

export async function exportSession(s) {
  const wb = new ExcelJS.Workbook();
  const teamName = (id) => s.teams.find((t) => t.id === id)?.name || '';
  const time = (at) => new Date(at).toLocaleString('en-IN');

  sheet(
    wb,
    'Summary',
    [
      ['Team', 30],
      ['Players', 10],
      ['Overseas', 10],
      ['Batters', 9],
      ['Bowlers', 9],
      ['All-rounders', 13],
      ['Keepers', 9],
      ['Purse (Cr)', 12],
      ['Spent (Cr)', 12],
      ['Remaining (Cr)', 15],
      ['RTM left', 10],
    ],
    s.teams.map((t) => {
      const q = squadOf(s, t.id);
      return [
        t.name,
        q.length,
        q.filter((p) => p.overseas).length,
        ...ROLES.map((r) => q.filter((p) => p.role === r).length),
        cr(t.purse),
        cr(spent(s, t.id)),
        cr(remaining(s, t.id)),
        t.rtmLeft,
      ];
    }),
  );

  sheet(
    wb,
    'Squads',
    [
      ['Team', 30],
      ['Player', 28],
      ['Role', 7],
      ['Overseas', 10],
      ['Price (Cr)', 12],
      ['How', 10],
    ],
    s.teams.flatMap((t) =>
      squadOf(s, t.id)
        .sort((a, b) => b.price - a.price)
        .map((p) => [t.name, p.name, p.role, p.overseas ? 'Yes' : 'No', cr(p.price), p.via || 'auction']),
    ),
  );

  sheet(
    wb,
    'Players',
    [
      ['Name', 28],
      ['Role', 7],
      ['Overseas', 10],
      ['Capped', 8],
      ['Base (L)', 10],
      ['Set', 20],
      ['Former team', 12],
      ['Status', 10],
      ['Sold to', 30],
      ['Price (Cr)', 12],
      ['Photo', 50],
    ],
    s.players.map((p) => [
      p.name,
      p.role,
      p.overseas ? 'Yes' : 'No',
      p.capped ? 'Yes' : 'No',
      p.base,
      s.sets.find((x) => x.id === p.set)?.name || '',
      p.team,
      p.status,
      teamName(p.soldTo),
      p.price ? cr(p.price) : '',
      p.img,
    ]),
  );

  const trades = (s.trades || []).filter((t) => t.status === 'done' || t.status === 'undone');
  if (trades.length)
    sheet(
      wb,
      'Trades',
      [
        ['Time', 22],
        ['Trade', 100],
        ['Status', 10],
      ],
      trades.map((t) => [time(t.doneAt), describe(s, t), t.status === 'done' ? 'Done' : 'Undone']),
    );

  // Only once published, so the file cannot spoil the result.
  const v = s.verdict?.status === 'done' ? s.verdict : null;
  if (v) {
    const aiName = (id) => AIS.find((a) => a.id === id)?.name || id;
    const used = AIS.filter((a) => v.ranking.some((r) => r.byAI?.some((x) => x.ai === a.id)));
    sheet(
      wb,
      'Ranking',
      [
        ['Rank', 7],
        ['Team', 30],
        ['Total', 9],
        ...RUBRIC.map((r) => [r.label, 14]),
        ['Penalty', 9],
        ...used.map((a) => [`${a.name} total`, 14]),
        ['Reason', 100],
      ],
      v.ranking.map((r) => [
        r.rank,
        teamName(r.teamId),
        r.total,
        ...RUBRIC.map((c) => r.sections?.[c.key] ?? ''),
        r.penalty || '',
        ...used.map((a) => r.byAI?.find((x) => x.ai === a.id)?.total ?? ''),
        r.byAI ? r.byAI.map((x) => `${aiName(x.ai)}: ${x.reason}`).join('\n') : r.reason,
      ]),
    );
    sheet(
      wb,
      'Ranking details',
      [
        ['Team', 30],
        ['Section', 26],
        ['Part', 22],
        ['AI', 10],
        ['Score', 8],
        ['Players', 44],
        ['Why', 90],
      ],
      v.ranking.flatMap((r) =>
        RUBRIC.flatMap((c) =>
          c.parts.flatMap((p) =>
            (r.byAI || []).map((x) => {
              const part = x.parts[p.key];
              return [teamName(r.teamId), c.label, p.label, aiName(x.ai), part.score, part.players.join(', '), part.why];
            }),
          ),
        ),
      ),
    );
    sheet(
      wb,
      'Playing 12',
      [
        ['Team', 30],
        ['Order', 7],
        ['Player', 28],
        ['Role', 7],
        ['Overseas', 10],
        ['Captain', 9],
        ['Picked by', 14],
      ],
      v.teams.flatMap((t) =>
        t.xi.map((p, i) => [
          t.name,
          i + 1,
          p.name,
          p.role,
          p.overseas ? 'Yes' : 'No',
          p.name === t.captain ? 'Yes' : '',
          t.autoPicked ? 'App' : 'Team',
        ]),
      ),
    );
  }

  sheet(
    wb,
    'Activity log',
    [
      ['Time', 22],
      ['Type', 10],
      ['What happened', 90],
    ],
    s.log.map((e) => [time(e.at), e.type, e.text]),
  );
  sheet(
    wb,
    'Settings',
    [
      ['Setting', 24],
      ['Value', 60],
    ],
    [
      ['Auction', s.name],
      ['Room code', s.code],
      ['Stage', s.phase],
      ['Created', time(s.createdAt)],
      ...Object.entries(s.settings).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : v]),
    ],
  );

  // Hidden sheet with the exact state, used by "Import".
  const hidden = wb.addWorksheet('_restore');
  hidden.state = 'veryHidden';
  const json = JSON.stringify(s);
  for (let i = 0; i < json.length; i += CHUNK) hidden.addRow([json.slice(i, i + CHUNK)]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function load(buffer) {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw new RuleError('That file is not a readable .xlsx workbook');
  }
  return wb;
}

export async function importSession(buffer, existing) {
  const hidden = (await load(buffer)).getWorksheet('_restore');
  if (!hidden) throw new RuleError('This workbook was not exported by this app');
  let json = '';
  hidden.eachRow((row) => {
    json += row.getCell(1).value;
  });
  let s;
  try {
    s = JSON.parse(json);
  } catch {
    throw new RuleError('The restore data in this file is damaged');
  }
  if (!s.id || !Array.isArray(s.teams) || !Array.isArray(s.players) || !s.settings) throw new RuleError('The restore data is incomplete');
  // Never overwrite a session that is already here: import it as a copy instead.
  if (existing.some((x) => x.id === s.id || x.code === s.code)) {
    s.id = randomUUID();
    s.code = newCode();
    s.name = `${s.name} (imported)`.slice(0, 60);
  }
  return s;
}

export const PLAYER_HEADERS = ['Name', 'Role', 'Overseas', 'Capped', 'Base (L)', 'Set', 'Former team', 'Photo'];

// Reads a player sheet (.xlsx) with the headers above; only "Name" is required.
export async function readPlayers(buffer) {
  const wb = await load(buffer);
  const ws = wb.getWorksheet('Players') || wb.worksheets[0];
  const col = {};
  ws.getRow(1).eachCell((cell, i) => {
    col[String(cell.value).trim().toLowerCase()] = i;
  });
  if (!col.name) throw new RuleError('The first row needs a "Name" column');
  const rows = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const get = (h) => (col[h] ? String(row.getCell(col[h]).text ?? '').trim() : '');
    if (!get('name')) return;
    rows.push({
      name: get('name'),
      role: get('role').toUpperCase(),
      overseas: get('overseas'),
      capped: get('capped'),
      base: get('base (l)'),
      set: get('set'),
      team: get('former team'),
      img: get('photo'),
    });
  });
  if (rows.length > 2000) throw new RuleError('Too many rows');
  return rows;
}
