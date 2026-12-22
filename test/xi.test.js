import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../server/engine.js';
import * as XI from '../server/xi.js';
import { toSlots, placeAt, swap } from '../public/js/slots.js';
import { rank, RUBRIC, PENALTY_UNLOCKED, chatPrompt, parseAnswer, chatKeys } from '../server/judge.js';

const PARTS = RUBRIC.flatMap((r) => r.parts.map((p) => p.key));
// One AI's pasted answer: the same score for every part, unless `over` changes some.
const row = (team, score, player, over = {}) => ({
  team,
  reason: `${team} reason.`,
  ...Object.fromEntries(PARTS.map((k) => [k, [score, [player], `${player} decides it`]])),
  ...over,
});
const answer = (...teams) => JSON.stringify({ teams, verdict: 'The best side is the best.' });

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

test('Playing 12 rules: 12 players, a keeper, at most 4 overseas, a captain', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  const wk = ids(s, t, (p) => p.role === 'WK', 1);
  const local = ids(s, t, (p) => p.role !== 'WK' && !p.overseas, 7);
  const os = ids(s, t, (p) => p.overseas, 5);
  const noKeeper = ids(s, t, (p) => p.role !== 'WK' && !p.overseas, 8).concat(os.slice(0, 4));
  assert.match(XI.xiProblems(s, t, { ids: noKeeper, captain: noKeeper[0] }).join(), /wicketkeeper/);
  const tooManyOs = [...wk, ...ids(s, t, (p) => p.role !== 'WK' && !p.overseas, 6), ...os];
  assert.match(XI.xiProblems(s, t, { ids: tooManyOs, captain: wk[0] }).join(), /overseas/);
  const good = [...wk, ...local, ...os.slice(0, 4)];
  assert.match(XI.xiProblems(s, t, { ids: good, captain: null }).join(), /captain/);
  assert.match(XI.xiProblems(s, t, { ids: good.slice(0, 11), captain: wk[0] }).join(), /exactly 12/);
  assert.deepEqual(XI.xiProblems(s, t, { ids: good, captain: wk[0] }), []);

  XI.saveXI(s, t, { ids: tooManyOs, captain: wk[0] });
  assert.throws(() => XI.lockXI(s, t, true), /overseas/);
  XI.saveXI(s, t, { ids: good, captain: wk[0] });
  XI.lockXI(s, t, true);
  assert.throws(() => XI.saveXI(s, t, { ids: [], captain: null }), /Unlock/);
});

test('XI: drafted during the auction, locked after it, frozen once the ranking starts', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  const squad = E.squadOf(s, t).map((p) => p.id);
  s.phase = 'lobby';
  assert.throws(() => XI.saveXI(s, t, { ids: [] }), /opens once the auction starts/);
  s.phase = 'live';
  XI.saveXI(s, t, { ids: squad.slice(0, 3), captain: squad[0] });
  assert.deepEqual(s.xi[t].ids, toSlots(squad.slice(0, 3)), 'a draft from the first purchases, in 12 slots');
  assert.throws(() => XI.lockXI(s, t, true), /once the auction is finished/);
  s.phase = 'finished';
  s.verdict = { status: 'awaiting' };
  assert.throws(() => XI.saveXI(s, t, { ids: [] }), /already started/);
  delete s.verdict;
  XI.saveXI(s, t, { ids: ['nobody'], captain: 'nobody' });
  assert.deepEqual(s.xi[t].ids, toSlots([]), 'players outside the squad are dropped from a draft');
});

test('auto XI is always valid, even with a squad heavy on overseas players', () => {
  const s = finished([
    [
      ['WK', true, 2],
      ['BAT', true, 5],
      ['BOWL', true, 4],
      ['BAT', false, 3],
      ['BOWL', false, 5],
    ],
  ]);
  const t = s.teams[0].id;
  const auto = XI.autoXI(s, t);
  assert.deepEqual(XI.xiProblems(s, t, auto), []);
});

test('short squads play what they have and finish last; unlocked teams lose points', () => {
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

  const [ka, kb, kc] = chatKeys(teams);
  const chatgpt = parseAnswer(teams, answer(row(ka, 70, ''), row(kb, 71, ''), row(kc, 99, '')));
  const r = rank(teams, { chatgpt });
  assert.deepEqual(
    r.map((x) => x.teamId),
    [a, b, c],
    'B loses its 1-point lead to the penalty; C is short',
  );
  assert.equal(r[1].penalty, PENALTY_UNLOCKED);
  assert.equal(r[0].total, 70);
});

test('cancelling a sale clears the ranking and unlocks every side', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  XI.saveXI(s, t, XI.autoXI(s, t));
  XI.lockXI(s, t, true);
  s.verdict = { status: 'done' };
  XI.resetAfterSquadChange(s);
  assert.equal(s.verdict, undefined);
  assert.equal(s.xi[t].locked, false);
});

test('rubric: weights add up to 100 and part keys are unique', () => {
  assert.equal(
    RUBRIC.reduce((n, r) => n + r.weight, 0),
    100,
  );
  assert.equal(new Set(PARTS).size, PARTS.length);
});

test('the prompt lists every team and part, and no prices', () => {
  const teams = XI.lineups(finished([FULL, FULL, FULL]));
  const prompt = chatPrompt(teams);
  for (const k of ['CSK', 'MI', 'RCB']) assert.match(prompt, new RegExp(`===== ${k} =====`));
  for (const k of PARTS) assert.match(prompt, new RegExp(`- ${k}: `));
  assert.match(prompt, /12\. /);
  assert.doesNotMatch(prompt, /₹|Cr\b/);
});

test('three AI answers are averaged, and each score keeps its players and reason', () => {
  const s = finished([FULL, FULL, FULL]);
  for (const t of s.teams) {
    XI.saveXI(s, t.id, XI.autoXI(s, t.id));
    XI.lockXI(s, t.id, true);
  }
  const teams = XI.lineups(s);
  const [a, b] = teams;
  const [p1, p2] = a.xi.map((p) => p.name);
  const answers = {
    chatgpt: parseAnswer(teams, answer(row('CSK', 80, p1, { openers: [95, [p1], 'Great start'] }), row('MI', 70, ''), row('RCB', 60, ''))),
    claude: parseAnswer(teams, answer(row('CSK', 60, p2, { openers: [65, [p2, p1], 'Fine'] }), row('MI', 76, ''), row('RCB', 60, ''))),
    gemini: parseAnswer(teams, answer(row('CSK', 70, p1), row('MI', 76, ''), row('RCB', 60, ''))),
  };
  const r = rank(teams, answers);
  assert.deepEqual(
    r.map((x) => x.teamId),
    [b.teamId, a.teamId, teams[2].teamId],
  );
  assert.equal(r[0].total, 74);
  const csk = r[1];
  assert.equal(csk.parts.openers.score, 76.7, '(95 + 65 + 70) / 3');
  assert.equal(csk.sections.batting, 72.2, 'openers 76.67, middle 70, finishers 70');
  assert.equal(csk.total, 70.4);
  assert.equal(csk.parts.openers.players[0], p1, 'named by all three');
  assert.equal(csk.byAI[0].total, 81);
  assert.equal(csk.byAI[1].parts.openers.why, 'Fine');
  assert.equal(rank(teams, { gemini: answers.gemini })[0].total, 76, 'one answer is enough');
});

test('reading an answer: chat text, other shapes, invented players and gaps', () => {
  const teams = XI.lineups(finished([FULL, FULL]));
  const [a, b] = teams;
  const mine = a.xi[0].name;
  const good = answer(
    row('csk', 80, mine, { openers: { score: '81', players: [mine, 'Don Bradman', b.xi[0].name], why: 'Mine only' } }),
    row('Mumbai Indians', 70, ''),
  );
  const out = parseAnswer(teams, `Here you go:\n\`\`\`json\n${good}\n\`\`\`\nHope this helps!`);
  assert.deepEqual(out.teams[a.teamId].parts.openers, { score: 81, players: [mine], why: 'Mine only' });
  assert.equal(out.verdict, 'The best side is the best.');
  assert.ok(parseAnswer(teams, good.replace('"csk"', '“csk”').replace(/\}$/, ',}')), 'curly quotes and a trailing comma');

  assert.throws(() => parseAnswer(teams, answer(row('CSK', 70, '')), 'Claude'), /MI.*Ask Claude/);
  assert.throws(() => parseAnswer(teams, answer(row('CSK', 70, '', { death: null }), row('MI', 70, ''))), /CSK \(death\)/);
  assert.throws(() => parseAnswer(teams, answer(row('CSK', 70, '', { death: [170, [], ''] }), row('MI', 70, ''))), /CSK \(death\)/);
  assert.throws(() => parseAnswer(teams, good.slice(0, 300)), /cut off/);
  assert.throws(() => parseAnswer(teams, 'no json here'), /Could not read/);
});

test('auctions saved before the Playing 12 open for a twelfth player', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  const eleven = XI.autoXI(s, t).ids.slice(0, 11);
  s.xi = { [t]: { ids: eleven, captain: eleven[0], locked: true } };
  s.verdict = { status: 'awaiting', method: 'chatgpt', teams: [], prompt: '' };
  XI.upgrade(s);
  assert.equal(s.verdict, undefined);
  assert.equal(s.xi[t].locked, false);
  assert.equal(s.xi[t].ids.length, 11);
});

test('XI: hidden from everyone else, host included, until every team has locked', () => {
  const s = finished([FULL, FULL]);
  const [a, b] = s.teams.map((x) => x.id);
  for (const id of [a, b]) XI.saveXI(s, id, XI.autoXI(s, id));
  XI.lockXI(s, a, true);
  assert.equal(XI.revealed(s), false, 'one team still picking');
  XI.lockXI(s, b, true);
  assert.equal(XI.revealed(s), true);
  XI.lockXI(s, b, false);
  assert.equal(XI.revealed(s), false, 'unlocking hides them again');
});

test('My 12 slots: placing pushes down only to the next empty slot', () => {
  const at = (pairs) => toSlots(Object.assign([], ...pairs.map(([pos, id]) => ({ [pos - 1]: id }))));
  // 1 Gill, 2 Iyer, 3 Rana, 4-6 empty, 7 Russell
  let s = at([
    [1, 'gill'],
    [2, 'iyer'],
    [3, 'rana'],
    [7, 'russell'],
  ]);
  s = placeAt(s, 'hardik', 1); // slot 2 is taken: Iyer and Rana move down into the gap at 4
  assert.deepEqual(s.slice(0, 7), ['gill', 'hardik', 'iyer', 'rana', null, null, 'russell']);
  s = placeAt(s, 'hardik', 5); // moving Hardik to an empty 6 frees slot 2
  assert.deepEqual(s.slice(0, 7), ['gill', null, 'iyer', 'rana', null, 'hardik', 'russell'], 'moving frees the old slot');
  s = placeAt(s, 'rinku', 1); // empty again: Rinku just goes in
  assert.deepEqual(s.slice(0, 7), ['gill', 'rinku', 'iyer', 'rana', null, 'hardik', 'russell']);
  s = placeAt(s, 'russell', 2); // 7 to 3: Iyer and Rana move down into the gap at 5; slot 7 frees up
  assert.deepEqual(s.slice(0, 7), ['gill', 'rinku', 'russell', 'iyer', 'rana', 'hardik', null]);
  const full = toSlots(Array.from({ length: 12 }, (_, i) => `p${i + 1}`));
  const pushed = placeAt(full, 'new', 0);
  assert.deepEqual([pushed[0], pushed[11]], ['new', 'p11'], 'no gap below: the player at 12 drops to the bench');
  assert.ok(!pushed.includes('p12'));
  assert.deepEqual(swap(toSlots(['a']), 0, 1).slice(0, 2), [null, 'a'], 'arrows move into empty slots too');
});

test('My 12 slots are saved as 12, and only filled slots count', () => {
  const s = finished([FULL]);
  const t = s.teams[0].id;
  const auto = XI.autoXI(s, t);
  const gappy = placeAt(toSlots(auto.ids.slice(0, 11)), auto.ids[11], 11);
  XI.saveXI(s, t, { ids: [null, ...gappy.slice(0, 11)], captain: auto.captain });
  assert.equal(s.xi[t].ids.length, 12);
  assert.equal(s.xi[t].ids[0], null);
  assert.match(XI.xiProblems(s, t, s.xi[t]).join(), /Pick exactly 12 players \(11 picked\)/);
  XI.saveXI(s, t, { ids: gappy, captain: auto.captain });
  assert.deepEqual(XI.xiProblems(s, t, s.xi[t]), []);
  XI.lockXI(s, t, true);
  assert.deepEqual(
    XI.lineups(s)[0].xi.map((p) => p.id),
    gappy,
    'the AI gets the batting order',
  );
});
