import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statParts, seasonFigures } from '../public/js/figures.js';

const stats = JSON.parse(readFileSync(new URL('../public/data/player-stats.json', import.meta.url), 'utf8'));
const career = { m: 120, runs: 2100, avg: 28.4, sr: 140.2, hs: '91', w: 80, econ: 8.12, bavg: 27.5, best: '4/21' };

test('bidding line: four items for every role, so an all-rounder fits on one line', () => {
  const rec = { ipl: career };
  assert.deepEqual(statParts({ role: 'BAT' }, rec), { label: 'IPL', parts: ['120 M', '2,100 runs', 'Avg 28.4', 'SR 140.2'] });
  assert.deepEqual(statParts({ role: 'WK' }, rec).parts, ['120 M', '2,100 runs', 'Avg 28.4', 'SR 140.2']);
  assert.deepEqual(statParts({ role: 'BOWL' }, rec).parts, ['120 M', '80 wkts', 'Econ 8.12', 'Avg 27.5']);
  assert.deepEqual(statParts({ role: 'AR' }, rec).parts, ['2,100 runs', 'SR 140.2', '80 wkts', 'Econ 8.12']);
  // Across the real data no line is ever longer than four items.
  for (const [name, r] of Object.entries(stats.players)) {
    for (const role of ['BAT', 'WK', 'BOWL', 'AR']) {
      const line = statParts({ role }, r);
      if (line) assert.ok(line.parts.length <= 4, `${name} as ${role}: ${line.parts.join(' · ')}`);
    }
  }
});

test('season card: four headline numbers chosen by role, a dash where the data has none', () => {
  assert.deepEqual(seasonFigures({ role: 'BAT' }, career), [
    ['Runs', '2,100'],
    ['Average', 28.4],
    ['Strike rate', 140.2],
    ['Highest', '91'],
  ]);
  assert.deepEqual(
    seasonFigures({ role: 'WK' }, career).map(([l]) => l),
    ['Runs', 'Average', 'Strike rate', 'Highest'],
  );
  assert.deepEqual(seasonFigures({ role: 'BOWL' }, career), [
    ['Wickets', '80'],
    ['Economy', 8.12],
    ['Average', 27.5],
    ['Best', '4/21'],
  ]);
  assert.deepEqual(
    seasonFigures({ role: 'AR' }, career).map(([l]) => l),
    ['Runs', 'Strike rate', 'Wickets', 'Economy'],
  );
  // A batter who never bowled has no economy, and a batter never out has no average.
  assert.deepEqual(seasonFigures({ role: 'AR' }, { m: 3, runs: 40, w: 0, sr: 150 }), [
    ['Runs', '40'],
    ['Strike rate', 150],
    ['Wickets', '0'],
    ['Economy', '–'],
  ]);
  // The data has a latest season for most players, and each gives four numbers.
  const seasons = Object.values(stats.players).filter((r) => r.ipl_last);
  assert.ok(seasons.length > 100);
  for (const r of seasons) assert.equal(seasonFigures({ role: 'AR' }, r.ipl_last).length, 4);
});
