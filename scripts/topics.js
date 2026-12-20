// Unticked topics must never appear: play many games with different topic selections and
// check every question comes from a ticked topic.
'use strict';
const Q = require('../server/questions');
const { Game } = require('../server/game');
const fakeIo = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
const ids = Q.CATEGORIES.map((c) => c.id);
let fail = 0, games = 0, questions = 0;

const selections = [...ids.map((c) => [c]), ids.filter((c) => c !== 'history'), ['music', 'sport'], ['world', 'history', 'tech']];
for (let k = 0; k < 40; k++) selections.push(ids.filter(() => Math.random() < 0.4).concat(ids[k % ids.length]));

for (const cats of selections) {
  for (let rep = 0; rep < 3; rep++) {
    const g = new Game(fakeIo);
    g.updateSettings({ count: 30, seconds: 10, cats }); // same path the host's checkboxes use
    g.join('Ann', { id: 'a' });
    g.start();
    games++;
    for (const q of g.questions) {
      questions++;
      if (!cats.includes(q.cat)) { fail++; console.log('FAIL: ticked', cats.join(','), 'but got', q.cat, '-', q.label); }
    }
    g.destroy();
  }
}
// Unticking everything is refused (the host must keep at least one topic).
const g = new Game(fakeIo);
g.updateSettings({ cats: ['music'] });
g.updateSettings({ cats: [] });
if (g.settings.cats.join() !== 'music') { fail++; console.log('FAIL: empty topic list should keep the previous selection'); }
g.destroy();
console.log(fail ? `${fail} topic leaks` : `ok  - ${games} games, ${questions} questions: only ticked topics ever appeared`);
process.exit(fail ? 1 : 0);
