// The default player pool: set sizes, the set editor's export checks, and the stats file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SETS } from '../server/players.js';
import { defaultPlayers, FRANCHISES, TOP_SETS } from '../server/seed.js';
import * as E from '../server/engine.js';
import { validate, render, capOf } from '../scripts/apply-sets.mjs';

const stats = JSON.parse(readFileSync(new URL('../public/data/player-stats.json', import.meta.url), 'utf8'));
const rows = (text) => text.trim().split('\n');

test('every set is within its size limit: marquees 10, wicketkeepers 5, the rest 8', () => {
  for (const [id, name, text] of SETS) {
    const cap = id.startsWith('marquee') ? 10 : id.startsWith('wk') ? 5 : 8;
    assert.equal(capOf(id), cap);
    assert.ok(rows(text).length <= cap, `${name} has ${rows(text).length}`);
  }
});

test('the pool is clean: unique names, known teams and roles, and role sets hold that role', () => {
  const players = defaultPlayers();
  assert.equal(new Set(players.map((p) => p.name)).size, players.length, 'nobody is listed twice');
  const teams = new Set(['', ...FRANCHISES.map((f) => f.code)]);
  const want = { bat: 'BAT', bowl: 'BOWL', ar: 'AR', wk: 'WK' };
  for (const p of players) {
    assert.ok(teams.has(p.team), `${p.name}: ${p.team}`);
    const kind = /^(bat|bowl|ar|wk)\d+$/.exec(p.set)?.[1];
    if (kind) assert.equal(p.role, want[kind], `${p.name} sits in ${p.set}`);
  }
  for (const gone of ['MS Dhoni', 'Mitch Marsh', 'Marco Jansen', 'Liam Livingstone', 'Travis Head', 'Mitchell Starc'])
    assert.ok(!players.some((p) => p.name === gone), `${gone} left the IPL`);
});

test('a set editor export is checked before it can replace the player list', () => {
  const p = { name: 'A Player', role: 'BAT', base: 30, team: '', flags: 'U', photo: '' };
  const ok = { format: 'auction-room-sets', sets: [{ id: 'bat1', name: 'Batters 1', players: [p] }], bench: [] };
  assert.deepEqual(validate(ok), []);
  const out = render(ok, '// header\n');
  assert.ok(out.startsWith("// header\nexport const SETS = [\n  [\n    'bat1',\n    'Batters 1',\n"));
  assert.ok(out.includes('\n    A Player | BAT | 30 |  | U |\n'), 'one row per player, columns kept in place');
  const nine = Array.from({ length: 9 }, (_, i) => ({ ...p, name: `P${i}` }));
  assert.match(validate({ ...ok, sets: [{ id: 'bat1', name: 'Batters 1', players: nine }] })[0], /limit is 8/);
  assert.match(validate({ ...ok, sets: [{ id: 'wk1', name: 'Wicketkeepers 1', players: nine.slice(0, 6) }] })[0], /limit is 5/);
  assert.match(validate({ ...ok, sets: [{ id: 'bat1', name: 'B', players: [p, p] }] })[0], /listed twice/);
  assert.match(validate({ ...ok, sets: [{ id: 'bat1', name: 'B', players: [{ ...p, name: 'Bad | name' }] }] })[0], /cannot hold/);
  assert.match(validate({ ...ok, sets: [{ id: 'extra', name: 'B', players: [p] }] })[0], /not one the app orders/);
  assert.deepEqual(validate({ sets: [] }), ['Not a set editor export']);
});

test('career stats cover the pool and only ever name players in it', () => {
  const names = new Set(defaultPlayers().map((p) => p.name));
  const covered = Object.keys(stats.players);
  assert.match(stats.through, /^IPL \d{4}$/);
  assert.ok(
    covered.every((n) => names.has(n)),
    'no stats for a player who is not in the pool',
  );
  assert.ok(covered.length / names.size > 0.95, `${covered.length} of ${names.size} have stats`);
  const kohli = stats.players['Virat Kohli'].ipl;
  assert.ok(kohli.m > 250 && kohli.runs > 8000 && kohli.sr > 120, 'the numbers are career numbers');
  assert.equal(stats.players['Rashid Khan'].t20i, undefined, 'incomplete T20I records are not shown');
});

test('Top players runs the top sets; everyone else is a reserve, not lost', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'], preset: 'top' });
  const top = new Set(TOP_SETS);
  assert.equal(s.preset, 'top');
  for (const p of s.players) {
    if (top.has(p.set)) assert.equal(p.status, 'pool', p.name);
    else assert.ok(p.status === 'withdrawn' && p.reserve, `${p.name} waits as a reserve`);
  }
  const inTop = s.players.filter((p) => p.status === 'pool').length;
  assert.ok(inTop > 140 && inTop < 180, `${inTop} players in Top players`);
  // Ticking a few reserves in by hand keeps the rest as reserves.
  const extra = s.players.find((p) => p.set === 'bat6');
  E.selectPool(s, [...s.players.filter((p) => p.status === 'pool').map((p) => p.id), extra.id]);
  assert.equal(extra.status, 'pool');
  assert.ok(s.players.filter((p) => p.reserve).length === s.players.filter((p) => p.status === 'withdrawn').length);
  E.applyPreset(s, 'all');
  assert.ok(
    s.players.every((p) => p.status === 'pool' && !p.reserve),
    'All players brings everyone in',
  );
  assert.equal(E.createSession({ teams: ['CSK', 'MI'] }).preset, 'all', 'the API default stays every player');
  assert.throws(() => E.applyPreset(s, 'best'), /Unknown player list/);
});

test('reserves can be brought back, after every unsold player', () => {
  const s = E.createSession({ teams: ['CSK', 'MI'], preset: 'top' });
  s.settings.rtmEnabled = false;
  E.startAuction(s);
  while (s.phase === 'live') {
    E.nextPlayer(s, 0);
    if (s.current) E.hammer(s, 0); // nobody bids: everyone goes unsold
  }
  assert.equal(s.phase, 'accel_select');
  const reserve = s.players.find((p) => p.reserve && p.set === 'bowl7');
  const unsold = s.players.find((p) => p.status === 'unsold' && p.set === 'bat5');
  const team = s.teams[0].id;
  E.pickAccelerated(s, team, [reserve.id, unsold.id]);
  E.startAccelerated(s, 0);
  assert.deepEqual(s.queue, [unsold.id, reserve.id], 'unsold first, reserves at the bottom');
  assert.equal(reserve.status, 'pool');
  assert.equal(reserve.reserve, false);
});
