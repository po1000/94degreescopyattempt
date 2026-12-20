'use strict';
const crypto = require('crypto');
const { getMapViews } = require('./scenes/maps');
const D = require('./scenes/diagrams');

/* ------------------------------------------------------------ scene store -- */
const scenes = new Map(); // id -> { w, h, json }
function registerScene(id, scene) {
  scenes.set(id, { w: scene.w, h: scene.h, json: JSON.stringify({ w: scene.w, h: scene.h, svg: scene.svg }) });
  return id;
}
function dropScene(id) { scenes.delete(id); }
function getSceneJson(id) { const s = scenes.get(id); return s ? s.json : null; }
const diag = (s) => Math.hypot(s.w, s.h);

/* ------------------------------------------------------------- categories -- */
const CATEGORIES = [
  { id: 'world', name: 'World maps', desc: 'Countries, cities & landmarks' },
  { id: 'usa', name: 'USA', desc: 'States & cities' },
  { id: 'body', name: 'Body & teeth', desc: 'Organs, bones, teeth' },
  { id: 'science', name: 'Science & numbers', desc: 'Elements, planets, number lines' },
  { id: 'history', name: 'History', desc: 'Pin the year on a timeline' },
  { id: 'puzzles', name: 'Puzzles', desc: 'Clocks, shapes, piano, chess' },
];

// Each bank entry: { cat, make(seed) -> { label, sub, sceneId, targets, scale, temp? } }
const bank = [];
const fixed = (cat, q) => bank.push({ cat, make: () => q });

/* ------------------------------------------------------------------- maps -- */
const MAP_CONTENT = {
  world: {
    title: 'World map',
    regions: ['Brazil', 'Canada', 'Australia', 'India', 'Egypt', 'Mongolia', 'Kazakhstan', 'Argentina', 'Mexico',
      'Indonesia', 'Japan', 'Madagascar', 'Peru', 'South Africa', 'Iran', 'Saudi Arabia', 'Turkey', 'New Zealand',
      'Greenland', 'Norway', 'Chile', 'Nigeria', 'Algeria', 'Ethiopia', 'Colombia', 'Pakistan', 'Ukraine', 'Philippines'],
    points: [
      ['Mount Everest', 86.925, 27.9881], ['Tokyo', 139.6917, 35.6895], ['Sydney', 151.2093, -33.8688],
      ['New York City', -74.006, 40.7128], ['Rio de Janeiro', -43.1729, -22.9068], ['Moscow', 37.6173, 55.7558],
      ['Honolulu', -157.8583, 21.3069], ['Mount Kilimanjaro', 37.3556, -3.0674], ['Singapore', 103.8198, 1.3521],
      ['Los Angeles', -118.2437, 34.0522], ['Buenos Aires', -58.3816, -34.6037], ['Reykjavík', -21.9426, 64.1466],
      ['Mexico City', -99.1332, 19.4326], ['The Panama Canal', -79.68, 9.08], ['Cape Town', 18.4241, -33.9249],
      ['Dubai', 55.2708, 25.2048], ['London', -0.1276, 51.5072], ['Cairo', 31.2357, 30.0444],
    ],
  },
  europe: {
    title: 'Europe',
    regions: ['Spain', 'France', 'Germany', 'Italy', 'Poland', 'Ukraine', 'Sweden', 'Romania', 'Greece', 'Portugal',
      'Austria', 'Czechia', 'Hungary', 'Ireland', 'Finland', 'Belarus', 'Bulgaria', 'Netherlands', 'Switzerland',
      'Serbia', 'Croatia', 'Belgium', 'Denmark', 'Norway', 'Lithuania', 'Latvia', 'Estonia', 'Slovakia', 'United Kingdom'],
    names: { Czechia: 'Czechia (Czech Republic)' },
    points: [
      ['London', -0.1276, 51.5072], ['Paris', 2.3522, 48.8566], ['Berlin', 13.405, 52.52], ['Rome', 12.4964, 41.9028],
      ['Madrid', -3.7038, 40.4168], ['Vienna', 16.3738, 48.2082], ['Athens', 23.7275, 37.9838],
      ['Amsterdam', 4.9041, 52.3676], ['Warsaw', 21.0122, 52.2297], ['Prague', 14.4378, 50.0755],
      ['Lisbon', -9.1393, 38.7223], ['Dublin', -6.2603, 53.3498], ['Stockholm', 18.0686, 59.3293],
      ['Budapest', 19.0402, 47.4979], ['Barcelona', 2.1734, 41.3851], ['Munich', 11.582, 48.1351],
      ['Kyiv', 30.5234, 50.4501], ['Oslo', 10.7522, 59.9139], ['Copenhagen', 12.5683, 55.6761], ['Venice', 12.3155, 45.4408],
    ],
  },
  africa: {
    title: 'Africa',
    regions: ['Nigeria', 'Egypt', 'Kenya', 'South Africa', 'Madagascar', 'Ethiopia', 'Morocco', 'Algeria',
      'Dem. Rep. Congo', 'Ghana', 'Tanzania', 'Angola', 'Libya', 'Sudan', 'Namibia', 'Mali', 'Chad', 'Zambia',
      'Cameroon', 'Niger', 'Uganda', 'Botswana', 'Mozambique', 'Zimbabwe'],
    names: { 'Dem. Rep. Congo': 'Democratic Republic of the Congo' },
    points: [
      ['Cairo', 31.2357, 30.0444], ['Lagos', 3.3792, 6.5244], ['Nairobi', 36.8219, -1.2921], ['Cape Town', 18.4241, -33.9249],
      ['Mount Kilimanjaro', 37.3556, -3.0674], ['Marrakesh', -7.9811, 31.6295], ['Victoria Falls', 25.8572, -17.9243],
      ['Addis Ababa', 38.7578, 8.9806], ['Accra', -0.187, 5.6037], ['The Pyramids of Giza', 31.1342, 29.9792],
    ],
  },
  asia: {
    title: 'Asia',
    regions: ['China', 'India', 'Japan', 'Mongolia', 'Thailand', 'Vietnam', 'Pakistan', 'Afghanistan', 'Iran',
      'Saudi Arabia', 'Kazakhstan', 'Indonesia', 'Philippines', 'South Korea', 'Myanmar', 'Nepal', 'Iraq',
      'Malaysia', 'Bangladesh', 'Sri Lanka', 'North Korea', 'Laos', 'Cambodia', 'Uzbekistan', 'Oman', 'Yemen', 'Turkmenistan'],
    names: { Myanmar: 'Myanmar (Burma)' },
    points: [
      ['Mount Everest', 86.925, 27.9881], ['Tokyo', 139.6917, 35.6895], ['Beijing', 116.4074, 39.9042],
      ['Mumbai', 72.8777, 19.076], ['Singapore', 103.8198, 1.3521], ['Dubai', 55.2708, 25.2048],
      ['Bangkok', 100.5018, 13.7563], ['Seoul', 126.978, 37.5665], ['Shanghai', 121.4737, 31.2304],
      ['Hong Kong', 114.1694, 22.3193], ['New Delhi', 77.209, 28.6139], ['Manila', 120.9842, 14.5995],
      ['Jakarta', 106.8456, -6.2088], ['Hanoi', 105.8342, 21.0278], ['The Taj Mahal', 78.0421, 27.1751],
    ],
  },
  southamerica: {
    title: 'South America',
    regions: ['Brazil', 'Argentina', 'Chile', 'Peru', 'Colombia', 'Venezuela', 'Bolivia', 'Ecuador', 'Paraguay',
      'Uruguay', 'Guyana', 'Suriname'],
    points: [
      ['Rio de Janeiro', -43.1729, -22.9068], ['Buenos Aires', -58.3816, -34.6037], ['Lima', -77.0428, -12.0464],
      ['Santiago', -70.6693, -33.4489], ['Bogotá', -74.0721, 4.711], ['Machu Picchu', -72.545, -13.1631],
      ['Quito', -78.4678, -0.1807], ['São Paulo', -46.6333, -23.5505], ['Brasília', -47.8825, -15.7942],
      ['Caracas', -66.9036, 10.4806], ['Iguazu Falls', -54.4367, -25.6953], ['Cape Horn', -67.2667, -55.9833],
    ],
  },
  usa: {
    title: 'USA',
    regions: ['Texas', 'California', 'Florida', 'Alaska', 'Ohio', 'Colorado', 'Nevada', 'Michigan', 'Georgia',
      'Tennessee', 'Arizona', 'Montana', 'Kentucky', 'Utah', 'Oregon', 'Missouri', 'New York', 'Pennsylvania',
      'Washington', 'Louisiana', 'Kansas', 'Iowa', 'Wisconsin', 'Virginia', 'Oklahoma', 'Alabama', 'Minnesota',
      'Illinois', 'Idaho', 'Nebraska', 'Wyoming', 'North Carolina', 'South Dakota', 'Arkansas', 'Maine', 'New Mexico'],
    names: { Washington: 'Washington (state)', Georgia: 'Georgia (state)' },
    points: [
      ['Chicago', -87.6298, 41.8781], ['Las Vegas', -115.1398, 36.1699], ['Seattle', -122.3321, 47.6062],
      ['Miami', -80.1918, 25.7617], ['Washington, D.C.', -77.0369, 38.9072], ['Denver', -104.9903, 39.7392],
      ['New Orleans', -90.0715, 29.9511], ['Boston', -71.0589, 42.3601], ['San Francisco', -122.4194, 37.7749],
      ['Houston', -95.3698, 29.7604], ['The Grand Canyon', -112.1129, 36.1069], ['Mount Rushmore', -103.4591, 43.8791],
      ['Old Faithful (Yellowstone)', -110.8281, 44.4605], ['Nashville', -86.7816, 36.1627], ['Atlanta', -84.388, 33.749],
      ['Salt Lake City', -111.891, 40.7608], ['Phoenix', -112.074, 33.4484], ['Detroit', -83.0458, 42.3314],
      ['Anchorage', -149.9003, 61.2181], ['Honolulu', -157.8583, 21.3069],
    ],
  },
};

function addMapQuestions() {
  const views = getMapViews();
  for (const [key, content] of Object.entries(MAP_CONTENT)) {
    const v = views[key];
    registerScene(v.id, v);
    const cat = key === 'usa' ? 'usa' : 'world';
    const d = diag(v);
    for (const name of content.regions) {
      const rings = v.regions[name];
      if (!rings || !rings.length) throw new Error(`Missing region ${name} on ${key}`);
      fixed(cat, {
        label: (content.names && content.names[name]) || name, sub: content.title, sceneId: v.id,
        targets: [{ type: 'poly', rings }], scale: d * 0.2,
      });
    }
    for (const [name, lon, lat] of content.points) {
      const p = v.project(lon, lat);
      if (!p || p[0] < 0 || p[1] < 0 || p[0] > v.w || p[1] > v.h) throw new Error(`Point ${name} off map ${key}`);
      fixed(cat, {
        label: name, sub: content.title, sceneId: v.id,
        targets: [{ type: 'circle', cx: p[0], cy: p[1], r: d * 0.012 }], scale: d * 0.2,
      });
    }
  }
}

/* --------------------------------------------------------------- diagrams -- */
function addBodyQuestions() {
  const body = D.bodyScene();
  registerScene('body', body);
  const sub = 'Human body · facing you';
  const list = [
    ['Heart', 'heart'], ['Liver', 'liver'], ['Stomach', 'stomach'], ['Appendix', 'appendix'], ['Spleen', 'spleen'],
    ['Pancreas', 'pancreas'], ['Gallbladder', 'gallbladder'], ['A kidney', 'kidneys'], ['Bladder', 'bladder'],
    ['Thyroid gland', 'thyroid'], ['Left kneecap', 'leftKneecap'], ['Right elbow', 'rightElbow'],
    ['Left wrist', 'leftWrist'], ['Right collarbone', 'rightCollarbone'], ['Brain', 'brain'],
  ];
  for (const [label, key] of list) {
    fixed('body', { label, sub, sceneId: 'body', targets: D.BODY_TARGETS[key], scale: diag(body) * 0.18 });
  }

  const teeth = D.teethScene();
  registerScene('teeth', teeth);
  const tlist = [
    ['Central incisor', 'central'], ['Lateral incisor', 'lateral'], ['Canine', 'canine'],
    ['First premolar', 'pm1'], ['Second premolar', 'pm2'], ['First molar', 'm1'], ['Second molar', 'm2'],
    ['Wisdom tooth (third molar)', 'm3'],
  ];
  for (const [label, key] of tlist) {
    fixed('body', { label, sub: 'Upper teeth · either side', sceneId: 'teeth', targets: teeth.regions[key], scale: diag(teeth) * 0.15 });
  }
}

function addScienceQuestions() {
  const pt = D.periodicScene();
  registerScene('periodic', pt);
  const elements = [
    ['Hydrogen', 'H', 1], ['Helium', 'He', 2], ['Carbon', 'C', 6], ['Oxygen', 'O', 8], ['Neon', 'Ne', 10],
    ['Sodium', 'Na', 11], ['Chlorine', 'Cl', 17], ['Potassium', 'K', 19], ['Calcium', 'Ca', 20], ['Iron', 'Fe', 26],
    ['Copper', 'Cu', 29], ['Silver', 'Ag', 47], ['Tin', 'Sn', 50], ['Iodine', 'I', 53], ['Platinum', 'Pt', 78],
    ['Gold', 'Au', 79], ['Mercury', 'Hg', 80], ['Lead', 'Pb', 82], ['Uranium', 'U', 92], ['Nitrogen', 'N', 7],
  ];
  for (const [name, sym, z] of elements) {
    fixed('science', { label: `${name} (${sym})`, sub: 'Periodic table', sceneId: 'periodic', targets: D.elementTarget(z), scale: diag(pt) * 0.15 });
  }

  const solar = D.solarScene();
  registerScene('solar', solar);
  for (const p of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Uranus', 'Neptune']) {
    fixed('science', { label: p, sub: 'Solar system · not to scale', sceneId: 'solar', targets: solar.regions[p], scale: diag(solar) * 0.15 });
  }

  const lines = [
    ['\u03c0 (pi)', 'Number line', { min: 0, max: 5, step: 1 }, Math.PI],
    ['\u221a2', 'Number line', { min: 0, max: 3, step: 1 }, Math.SQRT2],
    ['e (Euler\u2019s number)', 'Number line', { min: 0, max: 5, step: 1 }, Math.E],
    ['\u221a50', 'Number line', { min: 0, max: 10, step: 1 }, Math.sqrt(50)],
    ['3/8', 'Number line', { min: 0, max: 1, step: 0.25 }, 3 / 8],
    ['2/3', 'Number line', { min: 0, max: 1, step: 0.25 }, 2 / 3],
    ['2\u00b9\u2070', 'Number line', { min: 0, max: 2000, step: 250 }, 1024],
    ['15% of 80', 'Number line', { min: 0, max: 20, step: 5 }, 12],
    ['\u22127 + 4.5', 'Number line', { min: -5, max: 5, step: 1 }, -2.5],
    ['17 \u00d7 3', 'Number line', { min: 0, max: 100, step: 10 }, 51],
    ['Water boils at sea level', 'Temperature in \u00b0F', { min: 0, max: 300, step: 50, unit: '\u00b0' }, 212],
    ['Water freezes', 'Temperature in \u00b0F', { min: 0, max: 100, step: 10, unit: '\u00b0' }, 32],
    ['Normal human body temperature', 'Temperature in \u00b0C', { min: 30, max: 45, step: 5, unit: '\u00b0' }, 37],
    ['Absolute zero', 'Temperature in \u00b0C', { min: -400, max: 100, step: 100, unit: '\u00b0' }, -273.15],
    ['Speed of sound in air (20 \u00b0C)', 'Metres per second', { min: 0, max: 1000, step: 100 }, 343],
    ['Average Earth\u2013Sun distance', 'Millions of km', { min: 0, max: 300, step: 50 }, 149.6],
    ['Bones in the adult human body', 'Count', { min: 0, max: 400, step: 50 }, 206],
    ['Height of Mount Everest', 'Metres', { min: 0, max: 12000, step: 1000 }, 8849],
    ['Atomic number of gold', 'Number line', { min: 0, max: 120, step: 10 }, 79],
    ['Water boils at sea level', 'Temperature in kelvin', { min: 0, max: 500, step: 100 }, 373.15],
  ];
  lines.forEach(([label, sub, spec, value], i) => {
    const sc = D.lineScene(spec);
    const id = 'line-s' + i;
    registerScene(id, sc);
    fixed('science', { label, sub, sceneId: id, targets: D.lineTarget(sc.X, value), scale: 860 * 0.15 });
  });
}

function addHistoryQuestions() {
  const eras = [
    [{ min: 1000, max: 2000, step: 100 }, [
      ['Battle of Hastings', 1066], ['Magna Carta is sealed', 1215], ['Fall of Constantinople', 1453],
      ['Columbus reaches the Americas', 1492], ['Martin Luther\u2019s 95 Theses', 1517], ['William Shakespeare is born', 1564],
      ['Defeat of the Spanish Armada', 1588], ['Great Fire of London', 1666], ['US Declaration of Independence', 1776],
      ['Storming of the Bastille', 1789], ['Battle of Waterloo', 1815], ['Darwin publishes On the Origin of Species', 1859],
      ['Abraham Lincoln is assassinated', 1865],
    ]],
    [{ min: 1900, max: 2020, step: 10 }, [
      ['Wright brothers\u2019 first powered flight', 1903], ['The Titanic sinks', 1912], ['World War I begins', 1914],
      ['Wall Street Crash', 1929], ['World War II ends', 1945], ['India gains independence', 1947],
      ['Sputnik 1 is launched', 1957], ['JFK is assassinated', 1963], ['First Moon landing', 1969],
      ['Chernobyl disaster', 1986], ['Fall of the Berlin Wall', 1989], ['Nelson Mandela is released', 1990],
      ['Dissolution of the Soviet Union', 1991], ['Euro notes and coins enter circulation', 2002],
      ['Facebook launches', 2004], ['First iPhone is released', 2007],
    ]],
  ];
  eras.forEach(([spec, events], e) => {
    const sc = D.lineScene(spec);
    const id = 'timeline-' + e;
    registerScene(id, sc);
    for (const [label, year] of events) {
      // Centre of the year, so anywhere inside that year counts.
      fixed('history', { label, sub: 'Timeline \u00b7 year', sceneId: id, targets: D.lineTarget(sc.X, year + 0.5), scale: 860 * 0.15 });
    }
  });
}

function addPuzzleQuestions() {
  const piano = D.pianoScene();
  registerScene('piano', piano);
  const notes = [['An F\u266f key', 'F#'], ['A B\u266d key', 'A#'], ['An E key', 'E'], ['A G key', 'G'],
    ['A C\u266f key', 'C#'], ['An A key', 'A'], ['An E\u266d key', 'D#'], ['A B key', 'B']];
  for (const [label, n] of notes) {
    fixed('puzzles', { label, sub: 'Piano · any octave', sceneId: 'piano', targets: piano.regions[n], scale: diag(piano) * 0.15 });
  }

  const chess = D.chessScene();
  registerScene('chess', chess);
  const sq = [['Square e4', ['e4']], ['Square g7', ['g7']], ['Square c3', ['c3']], ['Square h1', ['h1']],
    ['Where the white king starts', ['e1']], ['Where the black queen starts', ['d8']],
    ['Where a white knight starts', ['b1', 'g1']], ['Where a black bishop starts', ['c8', 'f8']]];
  for (const [label, list] of sq) {
    fixed('puzzles', { label, sub: 'Chessboard · white at the bottom', sceneId: 'chess', targets: list.map(D.squareTarget), scale: diag(chess) * 0.15 });
  }

  for (let i = 0; i < 4; i++) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const c = D.clockScene(seed);
        const id = registerScene('gen-' + crypto.randomBytes(6).toString('hex'), c.scene);
        return { label: `The clock showing ${c.time}`, sub: 'Clocks', sceneId: id, targets: c.targets, scale: diag(c.scene) * 0.15, generated: true };
      },
    });
  }
  for (const kind of Object.keys(D.SHAPE_PUZZLES)) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const s = D.shapesScene(kind, seed);
        const id = registerScene('gen-' + crypto.randomBytes(6).toString('hex'), s.scene);
        return { label: s.label, sub: 'Odd one out', sceneId: id, targets: s.targets, scale: diag(s.scene) * 0.12, generated: true };
      },
    });
  }
}

addMapQuestions();
addBodyQuestions();
addScienceQuestions();
addHistoryQuestions();
addPuzzleQuestions();

function countByCategory() {
  const c = {};
  for (const q of bank) c[q.cat] = (c[q.cat] || 0) + 1;
  return c;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Picks `n` questions spread across the chosen categories.
function pickQuestions(cats, n) {
  const pools = cats.map((c) => shuffle(bank.filter((q) => q.cat === c))).filter((p) => p.length);
  const picked = [];
  while (picked.length < n && pools.some((p) => p.length)) {
    for (const p of shuffle(pools.slice())) {
      if (picked.length >= n) break;
      if (p.length) picked.push(p.pop());
    }
  }
  const out = [];
  for (const entry of picked) {
    const q = entry.make(crypto.randomInt(2 ** 31));
    const s = scenes.get(q.sceneId);
    out.push({ ...q, w: s.w, h: s.h });
  }
  return out;
}

module.exports = { CATEGORIES, countByCategory, pickQuestions, getSceneJson, dropScene, _bank: bank, _scenes: scenes };
