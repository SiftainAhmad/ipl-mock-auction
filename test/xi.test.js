import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../server/engine.js';
import * as XI from '../server/xi.js';
import { judge, rank, PENALTY_UNLOCKED, chatPrompt, parseChat, chatKeys } from '../server/judge.js';

// Gives each team the first `n` players of the given role mix, then finishes the auction.
function finished(mixes) {
  const s = E.createSession({ teams: ['CSK', 'MI', 'RCB'].slice(0, mixes.length) });
  const free = (pred) => s.players.find((p) => !p.soldTo && pred(p));
  mixes.forEach((mix, i) => {
    for (const [role, overseas, n] of mix) {
      for (let k = 0; k < n; k++)
        Object.assign(
          free((p) => p.role === role && !!p.overseas === overseas),
          { soldTo: s.teams[i].id, status: 'sold', price: 100 + k },
        );
    }
  });
  s.phase = 'finished';
  return s;
}
const FULL = [
  ['WK', false, 2],
  ['BAT', false, 4],
  ['AR', false, 3],
  ['BOWL', false, 4],
  ['BAT', true, 3],
  ['BOWL', true, 3],
];
const ids = (s, teamId, pred, n) =>
  E.squadOf(s, teamId)
    .filter(pred)
    .slice(0, n)
    .map((p) => p.id);

test('XI rules: 11 players, a keeper, at most 4 overseas, a captain', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  const wk = ids(s, t, (p) => p.role === 'WK', 1);
  const local = ids(s, t, (p) => p.role !== 'WK' && !p.overseas, 6);
  const os = ids(s, t, (p) => p.overseas, 5);
  const noKeeper = ids(s, t, (p) => p.role !== 'WK' && !p.overseas, 7).concat(os.slice(0, 4));
  assert.match(XI.xiProblems(s, t, { ids: noKeeper, captain: noKeeper[0] }).join(), /wicketkeeper/);
  const tooManyOs = [...wk, ...ids(s, t, (p) => p.role !== 'WK' && !p.overseas, 5), ...os];
  assert.match(XI.xiProblems(s, t, { ids: tooManyOs, captain: wk[0] }).join(), /overseas/);
  const good = [...wk, ...local, ...os.slice(0, 4)];
  assert.match(XI.xiProblems(s, t, { ids: good, captain: null }).join(), /captain/);
  assert.match(XI.xiProblems(s, t, { ids: good.slice(0, 10), captain: wk[0] }).join(), /exactly 11/);
  assert.deepEqual(XI.xiProblems(s, t, { ids: good, captain: wk[0] }), []);

  XI.saveXI(s, t, { ids: tooManyOs, captain: wk[0] });
  assert.throws(() => XI.lockXI(s, t, true), /overseas/);
  XI.saveXI(s, t, { ids: good, captain: wk[0] });
  XI.lockXI(s, t, true);
  assert.throws(() => XI.saveXI(s, t, { ids: [], captain: null }), /Unlock/);
});

test('XI: only after the auction, and frozen once the ranking starts', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  s.phase = 'live';
  assert.throws(() => XI.saveXI(s, t, { ids: [] }), /after the auction/);
  s.phase = 'finished';
  s.verdict = { status: 'running' };
  assert.throws(() => XI.saveXI(s, t, { ids: [] }), /already started/);
  s.verdict = { status: 'error' };
  XI.saveXI(s, t, { ids: ['nobody'], captain: 'nobody' });
  assert.deepEqual(s.xi[t].ids, [], 'players outside the squad are dropped from a draft');
});

test('auto XI is always valid, even with a squad heavy on overseas players', () => {
  const s = finished([
    [
      ['WK', true, 2],
      ['BAT', true, 5],
      ['BOWL', true, 4],
      ['BAT', false, 3],
      ['BOWL', false, 4],
    ],
  ]);
  const t = s.teams[0].id;
  const auto = XI.autoXI(s, t);
  assert.deepEqual(XI.xiProblems(s, t, auto), []);
});

test('short squads play what they have and finish last; unlocked XIs lose points', async () => {
  const s = finished([
    FULL,
    FULL,
    [
      ['BAT', false, 6],
      ['BOWL', false, 3],
    ],
  ]);
  const [a, b, c] = s.teams.map((t) => t.id);
  assert.deepEqual(XI.squadIssues(s, c), ['only 9 players', 'no wicketkeeper']);
  XI.saveXI(s, a, XI.autoXI(s, a));
  XI.lockXI(s, a, true);
  const teams = XI.lineups(s);
  assert.equal(teams.find((t) => t.teamId === a).autoPicked, false);
  assert.equal(teams.find((t) => t.teamId === b).autoPicked, true);
  assert.equal(teams.find((t) => t.teamId === c).xi.length, 9);

  const scores = {
    [a]: { xi: 70, bench: 70, form: 70, value: 70 },
    [b]: { xi: 71, bench: 71, form: 71, value: 71 },
    [c]: { xi: 99, bench: 99, form: 99, value: 99 },
  };
  const r = rank(teams, scores);
  assert.deepEqual(
    r.map((x) => x.teamId),
    [a, b, c],
    'B loses its 1-point lead to the penalty; C is short',
  );
  assert.equal(r[1].penalty, PENALTY_UNLOCKED);
  assert.equal(r[0].total, 70);

  process.env.JUDGE_MOCK = '1';
  const seen = [];
  const out = await judge(teams, { onProgress: (d, n) => seen.push(`${d}/${n}`) });
  assert.deepEqual(seen, ['1/3', '2/3', '3/3']);
  assert.equal(out.ranking.length, 3);
  assert.equal(out.ranking.at(-1).teamId, c);
});

test('cancelling a sale clears the ranking and unlocks XIs', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  XI.saveXI(s, t, XI.autoXI(s, t));
  XI.lockXI(s, t, true);
  s.verdict = { status: 'done' };
  XI.resetAfterSquadChange(s);
  assert.equal(s.verdict, undefined);
  assert.equal(s.xi[t].locked, false);
  s.verdict = { status: 'running' };
  assert.throws(() => XI.resetAfterSquadChange(s), /Wait/);
});

test('ChatGPT path: the prompt lists every team, and a pasted answer becomes the ranking', () => {
  const s = finished([FULL, FULL, FULL]);
  const teams = XI.lineups(s);
  const keys = chatKeys(teams);
  assert.deepEqual(keys, ['CSK', 'MI', 'RCB']);
  const prompt = chatPrompt(teams);
  for (const k of keys) assert.match(prompt, new RegExp(`===== ${k} =====`));
  assert.match(prompt, /Bench:/);
  assert.match(prompt, /```json/);

  const reply = `Here is my ranking...\n1. MI\n\n\`\`\`json
{"teams":[{"team":"MI","xi":82,"bench":70,"form":75,"value":60,"reason":"Best XI."},
{"team":"csk","xi":70,"bench":70,"form":70,"value":70,"reason":"Solid."},
{"team":"Royal Challengers Bengaluru","xi":60,"bench":50,"form":55,"value":90,"reason":"Thin."}],"verdict":"MI win."}
\`\`\`\nHope this helps!`;
  const out = parseChat(teams, reply);
  assert.deepEqual(
    out.ranking.map((r) => keys[teams.findIndex((t) => t.teamId === r.teamId)]),
    ['MI', 'CSK', 'RCB'],
  );
  assert.equal(out.headline, 'MI win.');
  assert.equal(out.ranking[0].reason, 'Best XI.');
  // all three were auto-picked here, so each loses the penalty
  assert.equal(out.ranking[1].total, 70 - PENALTY_UNLOCKED);

  // Without the fence and with curly quotes still works; a missing team is named.
  assert.equal(parseChat(teams, reply.replace(/```(json)?/g, '').replace(/"team":"MI"/, '“team”:“MI”')).ranking.length, 3);
  assert.throws(() => parseChat(teams, '{"teams":[{"team":"MI","xi":1,"bench":1,"form":1,"value":1,"reason":""}]}'), /CSK, RCB/);
  assert.throws(() => parseChat(teams, 'no json here'), /Could not read/);
});
