// In-process check of the round-ending rule: it ends early only when every player hits 100°.
'use strict';
const { Game } = require('../server/game');
const { shapeCenter } = require('../server/geometry');
const fakeIo = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
const sock = (id) => ({ id });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fail = 0;
const check = (c, m) => { console.log((c ? 'ok  - ' : 'FAIL - ') + m); if (!c) fail++; };

(async () => {
  // Scoring: reaching 100 degrees always beats a near miss, and sooner is better.
  const { roundScore } = require('../server/geometry');
  const L = 20000;
  const late100 = roundScore([{ temp: 99, t: 500 }, { temp: 100, t: 19000 }], L).points;
  const early99 = roundScore([{ temp: 99, t: 500 }], L).points;
  const fast100 = roundScore([{ temp: 40, t: 300 }, { temp: 100, t: 2000 }], L).points;
  check(late100 > early99, `a late 100° (${late100}) beats an early 99° (${early99})`);
  check(fast100 > late100, `reaching 100° sooner scores more (${fast100} > ${late100})`);
  check(roundScore([], L).points === 0, 'no pins → 0 points');
  check(roundScore([{ temp: 80, t: 1000 }], L).points > roundScore([{ temp: 80, t: 15000 }], L).points, 'same temperature, earlier pin scores more');

  for (const allFind of [true, false]) {
    const g = new Game(fakeIo);
    g.updateSettings({ count: 5, seconds: 5 });
    const a = g.join('Ann', sock('a'), { c: 2, s: 1, e: 3, m: 0, h: 5 }).token, b = g.join('Bob', sock('b')).token;
    check(JSON.stringify(g.players.get(a).avatar) === '{"c":2,"s":1,"e":3,"m":0,"h":5}', 'avatar kept on join');
    g.setAvatar(a, { c: 99, s: -1, e: 'x' });
    check(Object.values(g.players.get(a).avatar).every((n) => Number.isInteger(n) && n >= 0), 'bad avatar parts are cleaned up');
    const before = JSON.stringify(g.players.get(b).avatar);
    g.start();
    g.setAvatar(b, { c: 1, s: 1, e: 1, m: 1, h: 1 });
    check(JSON.stringify(g.players.get(b).avatar) === before, 'avatars are locked once the game starts');
    g.beginQuestion(); // skip the 3 s intro
    const q = g.questions[0];
    const [hx, hy] = shapeCenter(q.targets[0]);
    check(g.pin(a, hx, hy).temp === 100, `Ann taps the answer → 100° (${q.label})`);
    check(typeof q.answer === 'string' && q.answer.length > 0, `question has a written answer: "${q.answer}"`);
    check(g.pin(a, 1, 1).error === 'already found', 'no more pins once you hit 100°');
    if (allFind) g.pin(b, hx, hy);
    else g.pin(b, 0, 0);
    await wait(1200);
    if (allFind) check(g.phase === 'reveal', 'everyone hit 100° → round ends early');
    else {
      check(g.phase === 'question', 'Bob still guessing → everyone waits');
      await wait(4200);
      check(g.phase === 'reveal', 'round ends when the time runs out');
    }
    g.destroy();
  }
  process.exit(fail ? 1 : 0);
})();
