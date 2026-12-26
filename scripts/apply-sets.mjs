// Writes server/players.js (and tools/pool-bench.json) from a set editor export.
//   node scripts/apply-sets.mjs path/to/auction-sets.json
// The export comes from tools/set-editor.html. Sets are checked against the size limits and
// every player is checked for the fields the app needs, so a bad file changes nothing.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROLES = new Set(['BAT', 'AR', 'WK', 'BOWL']);
const TEAMS = new Set(['', 'CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RR', 'RCB', 'SRH']);
export const capOf = (id) => (/^marquee/.test(id) ? 10 : /^wk\d+$/.test(id) ? 5 : 8);

export function validate(doc) {
  const errors = [];
  if (doc?.format !== 'auction-room-sets' || !Array.isArray(doc.sets)) return ['Not a set editor export'];
  const seen = new Set();
  for (const s of doc.sets) {
    if (!/^(marquee2?|(bat|bowl|ar|wk)\d+)$/.test(s.id)) errors.push(`Set id "${s.id}" is not one the app orders`);
    if (s.players.length > capOf(s.id)) errors.push(`${s.name} has ${s.players.length} players, the limit is ${capOf(s.id)}`);
    for (const p of s.players) {
      if (seen.has(p.name)) errors.push(`${p.name} is listed twice`);
      seen.add(p.name);
      if (!ROLES.has(p.role)) errors.push(`${p.name}: role "${p.role}"`);
      if (!Number.isInteger(p.base) || p.base < 20 || p.base > 200) errors.push(`${p.name}: base price ${p.base}`);
      if (!TEAMS.has(p.team)) errors.push(`${p.name}: team "${p.team}"`);
      if (/[|`$\\]/.test(p.name + p.photo)) errors.push(`${p.name}: characters the list cannot hold`);
    }
  }
  return errors;
}

const row = (p) => `    ${[p.name, p.role, p.base, p.team, p.flags, p.photo].join(' | ').trimEnd()}`;

export function render(doc, header) {
  const sets = doc.sets.map((s) => `  [\n    '${s.id}',\n    '${s.name}',\n    \`\n${s.players.map(row).join('\n')}\n  \`,\n  ],`);
  return `${header}export const SETS = [\n${sets.join('\n')}\n];\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: node scripts/apply-sets.mjs auction-sets.json');
    process.exit(2);
  }
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const errors = validate(doc);
  if (errors.length) {
    console.error(`Nothing written. Fix these in the editor first:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  const target = join(ROOT, 'server', 'players.js');
  const old = readFileSync(target, 'utf8');
  const header = old.slice(0, old.indexOf('export const SETS'));
  writeFileSync(target, render(doc, header));
  writeFileSync(join(ROOT, 'tools', 'pool-bench.json'), `${JSON.stringify(doc.bench || [], null, 1)}\n`);
  const n = doc.sets.reduce((a, s) => a + s.players.length, 0);
  console.log(`Wrote ${n} players in ${doc.sets.length} sets to server/players.js; ${(doc.bench || []).length} on the bench.`);
}
