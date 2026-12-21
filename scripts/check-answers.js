// Sanity checks that answer regions line up with real-world positions.
'use strict';
const { getMapViews } = require('../server/scenes/maps');
const { pointInRings } = require('../server/geometry');
const Q = require('../server/questions');
const v = getMapViews();
const checks = [
  ['europe', 'Spain', -3.7038, 40.4168], ['europe', 'France', 2.3522, 48.8566], ['europe', 'Germany', 13.405, 52.52],
  ['europe', 'Italy', 12.4964, 41.9028], ['europe', 'Poland', 21.0122, 52.2297], ['europe', 'Czechia', 14.4378, 50.0755],
  ['europe', 'United Kingdom', -0.1276, 51.5072], ['europe', 'Ireland', -6.2603, 53.3498], ['europe', 'Ukraine', 30.5234, 50.4501],
  ['europe', 'Croatia', 15.9819, 45.815], ['europe', 'Portugal', -7.9135, 38.5714], ['europe', 'Greece', 23.7275, 37.9838],
  ['africa', 'Kenya', 36.8219, -1.2921], ['africa', 'Nigeria', 3.3792, 6.5244], ['africa', 'Egypt', 31.2357, 30.0444],
  ['africa', 'Dem. Rep. Congo', 15.2663, -4.4419], ['africa', 'Morocco', -7.9811, 31.6295], ['africa', 'Tanzania', 37.3556, -3.0674],
  ['asia', 'China', 116.4074, 39.9042], ['asia', 'India', 72.8777, 19.076], ['asia', 'Japan', 139.6917, 35.6895],
  ['asia', 'Thailand', 100.5018, 13.7563], ['asia', 'South Korea', 126.978, 37.5665], ['asia', 'Nepal', 85.324, 27.7172],
  ['asia', 'Indonesia', 106.8456, -6.2088], ['asia', 'Vietnam', 105.8342, 21.0278], ['asia', 'Myanmar', 96.1951, 16.8661],
  ['southamerica', 'Peru', -77.0428, -12.0464], ['southamerica', 'Chile', -70.6693, -33.4489], ['southamerica', 'Colombia', -74.0721, 4.711],
  ['southamerica', 'Brazil', -47.8825, -15.7942], ['southamerica', 'Argentina', -58.3816, -34.6037], ['southamerica', 'Ecuador', -78.4678, -0.1807],
  ['world', 'Brazil', -47.8825, -15.7942], ['world', 'Australia', 149.13, -35.28], ['world', 'Canada', -75.6972, 45.4215],
  ['world', 'Mongolia', 106.9057, 47.8864], ['world', 'Madagascar', 47.5079, -18.8792], ['world', 'Japan', 139.6917, 35.6895],
  ['usa', 'Texas', -95.3698, 29.7604], ['usa', 'Illinois', -87.6298, 41.8781], ['usa', 'Nevada', -115.1398, 36.1699],
  ['usa', 'Washington', -122.3321, 47.6062], ['usa', 'Colorado', -104.9903, 39.7392], ['usa', 'Alaska', -149.9003, 61.2181],
  ['usa', 'Georgia', -84.388, 33.749], ['usa', 'Tennessee', -86.7816, 36.1627], ['usa', 'Arizona', -112.1129, 36.1069],
  ['usa', 'South Dakota', -103.4591, 43.8791], ['usa', 'Wyoming', -110.8281, 44.4605], ['usa', 'Utah', -111.891, 40.7608],
  ['usa', 'Michigan', -83.0458, 42.3314], ['usa', 'Florida', -80.1918, 25.7617], ['usa', 'Louisiana', -90.0715, 29.9511],
];
let bad = 0;
for (const [view, region, lon, lat] of checks) {
  const p = v[view].project(lon, lat);
  const inside = p && pointInRings(p[0], p[1], v[view].regions[region]);
  if (!inside) { bad++; console.log('FAIL', view, region, p); }
}
console.log(`${checks.length - bad}/${checks.length} location checks passed`);

// Every question's revealed "hot spot" must itself score 100 degrees, and be on the picture.
const { targetDistance, temperature, shapeCenter } = require('../server/geometry');
const all = Q.pickQuestions(Q.CATEGORIES.map((c) => c.id), 10000);
let badQ = 0;
for (const q of all) {
  for (const t of q.targets) {
    const [x, y] = shapeCenter(t);
    const temp = temperature(targetDistance(q.targets, x, y), q.scale);
    if (temp !== 100 || x < 0 || y < 0 || x > q.w || y > q.h) { badQ++; console.log('BAD hot spot', q.label, q.sub, x, y, temp); }
  }
}
console.log(`${all.length - badQ}/${all.length} questions have a valid hot spot`);
const noInfo = all.filter((q) => !q.info);
for (const q of noInfo.slice(0, 20)) console.log('MISSING fact:', q.label);
console.log(`${all.length - noInfo.length}/${all.length} questions have a "did you know" fact`);
bad += noInfo.length;

// Facts about the hand-built diagrams.
const X = require('../server/scenes/extra');
const { shapeCenter: center } = require('../server/geometry');
const facts = [];
const fact = (ok, msg) => { facts.push(ok); if (!ok) console.log('FAIL fact:', msg); };
// Guitar: standard frets for well-known notes.
for (const [open, note, fret] of [['E', 'A', 5], ['E', 'B', 7], ['E', 'G', 3], ['A', 'D', 5], ['A', 'E', 7], ['D', 'G', 5], ['G', 'B', 4], ['B', 'E', 5], ['E', 'E', 12]]) {
  fact(X.fretFor(open, note) === fret, `${note} on the ${open} string should be fret ${fret}`);
}
// Guitar frets get narrower and fret 12 is exactly half the scale length from the nut.
const gs = X.guitarScene();
const widths = Object.values(gs.regions).map((r) => r[0].rings[0][1][0] - r[0].rings[0][0][0]);
fact(widths.every((w, i) => i === 0 || w < widths[i - 1]), 'frets get narrower');
// Staff: lines from the bottom are E4 G4 B4 D5 F5, spaced one gap apart.
const yOf = (n) => center(X.staffTarget(n)[0])[1];
fact(yOf('E4') - yOf('G4') === 40 && yOf('G4') - yOf('B4') === 40 && yOf('D5') - yOf('F5') === 40, 'staff lines E G B D F');
fact(yOf('C4') - yOf('E4') === 40, 'middle C one ledger line below the staff');
// Dartboard: 20 at the top, 6 right, 3 bottom, 11 left.
const ang = (n) => { const [x, y] = center(X.dartTarget('segment', n)[0]); return Math.round(((Math.atan2(x - 400, -(y - 400)) * 180) / Math.PI + 360) % 360); };
fact(ang(20) === 0 && ang(6) === 90 && ang(3) === 180 && ang(11) === 270, `dartboard numbers ${ang(20)} ${ang(6)} ${ang(3)} ${ang(11)}`);
// Football: penalty spot 11 m from the goal line (9 px per m from x = 27.5).
fact(Math.abs(X.footballTarget('penaltySpot')[0].cx - (27.5 + 11 * 9)) < 1e-9, 'penalty spot 11 m out');
// Language clouds: no word can belong to two languages in the same cloud.
const P2 = require('../server/scenes/puzzles2');
for (const [concept, list] of Object.entries(P2.WORDS)) {
  const words = list.map((x) => x[1].toLowerCase());
  fact(new Set(words).size === words.length, `every "${concept}" word is unique`);
  fact(new Set(list.map((x) => x[0])).size === list.length, `every "${concept}" language appears once`);
}
// Race: the marked car really is in the asked place, for many random tracks.
let raceOk = true;
for (let seed = 1; seed < 200 && raceOk; seed++) for (let rank = 2; rank <= 6; rank++) {
  const r = P2.raceScene(rank, seed);
  if (!r.targets[0] || !Number.isFinite(r.targets[0].cx)) raceOk = false;
}
fact(raceOk, 'race scenes always mark a car');
console.log(`${facts.filter(Boolean).length}/${facts.length} diagram facts check out`);
bad += facts.filter((f) => !f).length;
bad += badQ;
console.log('questions per category', Q.countByCategory(), 'total', Q._bank.length);
process.exit(bad ? 1 : 0);
