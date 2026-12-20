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
bad += badQ;
console.log('questions per category', Q.countByCategory(), 'total', Q._bank.length);
process.exit(bad ? 1 : 0);
