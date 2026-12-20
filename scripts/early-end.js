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
  for (const allFind of [true, false]) {
    const g = new Game(fakeIo);
    g.updateSettings({ count: 5, seconds: 5 });
    const a = g.join('Ann', sock('a')).token, b = g.join('Bob', sock('b')).token;
    g.start();
    g.beginQuestion(); // skip the 3 s intro
    const q = g.questions[0];
    const [hx, hy] = shapeCenter(q.targets[0]);
    check(g.pin(a, hx, hy).temp === 100, `Ann taps the answer → 100° (${q.label})`);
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
