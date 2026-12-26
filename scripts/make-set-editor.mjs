// Builds tools/set-editor.html from server/players.js and tools/pool-bench.json.
//   node scripts/make-set-editor.mjs
// Open the file in a browser, move players between sets, fix roles, press Export, then run
// scripts/apply-sets.mjs on the exported file. The editor never touches the live site.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { SETS } from '../server/players.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const parse = (rows) =>
  rows
    .trim()
    .split('\n')
    .map((line) => {
      const [name, role, base, team = '', flags = '', photo = ''] = line.split('|').map((x) => x.trim());
      return { name, role, base: Number(base), team, flags, photo };
    });

const sets = SETS.map(([id, name, rows]) => ({ id, name, players: parse(rows) }));
const benchFile = join(ROOT, 'tools', 'pool-bench.json');
const bench = existsSync(benchFile) ? JSON.parse(readFileSync(benchFile, 'utf8')) : [];
// The version changes whenever the shipped list does, so the editor drops stale saved work.
const version = createHash('sha1').update(JSON.stringify({ sets, bench })).digest('hex').slice(0, 10);
const data = JSON.stringify({ version, sets, bench }).replace(/</g, '\\u003c');

const template = readFileSync(join(ROOT, 'tools', 'set-editor.template.html'), 'utf8');
const html = template.replace('/*DATA*/null/*END*/', data);
if (html === template) throw new Error('Data marker missing from the template');
writeFileSync(join(ROOT, 'tools', 'set-editor.html'), html);
console.log(
  `tools/set-editor.html: ${sets.reduce((a, s) => a + s.players.length, 0)} players in ${sets.length} sets, ${bench.length} on the bench`,
);
