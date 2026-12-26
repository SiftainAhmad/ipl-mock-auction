import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statParts, seasonParts } from '../public/js/figures.js';

const stats = JSON.parse(readFileSync(new URL('../public/data/player-stats.json', import.meta.url), 'utf8'));
const career = { m: 120, runs: 2100, avg: 28.4, sr: 140.2, hs: '91', w: 80, econ: 8.12, bavg: 27.5, best: '4/21' };
const short = (line) => line.parts.map(([, s]) => s);
const full = (line) => line.parts.map(([f]) => f);
const ROLES = ['BAT', 'WK', 'BOWL', 'AR'];

test('bidding line: four items for every role, a full form for laptops and a short one for phones', () => {
  const rec = { ipl: career };
  const bat = statParts({ role: 'BAT' }, rec);
  assert.equal(bat.label, 'IPL');
  assert.equal(bat.src, 'ipl');
  assert.deepEqual(full(bat), ['120 M', '2,100 runs', 'Avg 28.4', 'SR 140.2']);
  assert.deepEqual(short(bat), ['120 M', '2,100 R', 'Avg 28.4', 'SR 140.2']);
  assert.deepEqual(short(statParts({ role: 'WK' }, rec)), short(bat));
  assert.deepEqual(full(statParts({ role: 'BOWL' }, rec)), ['120 M', '80 wkts', 'Econ 8.12', 'Avg 27.5']);
  assert.deepEqual(short(statParts({ role: 'BOWL' }, rec)), ['120 M', '80 W', 'Eco 8.12', 'Avg 27.5']);
  assert.deepEqual(full(statParts({ role: 'AR' }, rec)), ['2,100 runs', 'SR 140.2', '80 wkts', 'Econ 8.12']);
  assert.deepEqual(short(statParts({ role: 'AR' }, rec)), ['2,100 R', 'SR 140.2', '80 W', 'Eco 8.12']);
  // A rate with nothing to divide by is left out rather than shown as a dash.
  assert.deepEqual(short(statParts({ role: 'AR' }, { ipl: { m: 9, runs: 40, w: 0, sr: 150 } })), ['40 R', 'SR 150', '0 W']);
});

test('bidding line: the badge says where the numbers come from', () => {
  assert.equal(statParts({ role: 'BAT' }, { ipl: { ...career, m: 4 }, t20i: career }).src, 't20i');
  assert.equal(statParts({ role: 'BAT' }, { t20: career }).src, 't20');
  assert.equal(statParts({ role: 'BAT' }, {}), null);
});

test('season line: the same items as the bidding line, under an IPL season badge', () => {
  const rec = { ipl: career, ipl_last: { ...career, m: 14, runs: 173, w: 11 } };
  const line = seasonParts({ role: 'AR' }, rec, '2026');
  assert.equal(line.label, 'IPL 2026');
  assert.equal(line.src, 'season');
  assert.deepEqual(short(line), ['173 R', 'SR 140.2', '11 W', 'Eco 8.12']);
  assert.equal(seasonParts({ role: 'AR' }, { ipl: career }, '2026'), null);
});

test('real data: no line is longer than four items, and the short form is never longer than the full one', () => {
  let longest = '';
  for (const [name, rec] of Object.entries(stats.players)) {
    for (const role of ROLES) {
      for (const line of [statParts({ role }, rec), seasonParts({ role }, rec, stats.lastSeason)].filter(Boolean)) {
        assert.ok(line.parts.length <= 4, `${name} as ${role}: ${full(line).join(' · ')}`);
        const text = `${line.label} ${short(line).join(' · ')}`;
        assert.ok(text.length <= `${line.label} ${full(line).join(' · ')}`.length);
        if (text.length > longest.length) longest = text;
      }
    }
  }
  // The widest short line must still fit a 360 px phone; the browser check measures it.
  assert.ok(longest.length <= 46, longest);
});
