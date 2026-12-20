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

// Each bank entry: { cat, make(seed) -> { label, sub, sceneId, targets, scale } }
// `scale` is the size of the picture (its diagonal, or the line length for number lines).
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
    title: 'Map of Europe',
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
    title: 'Map of Africa',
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
    title: 'Map of Asia',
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
    title: 'Map of South America',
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
    title: 'Map of the USA',
    regions: ['Texas', 'California', 'Florida', 'Alaska', 'Ohio', 'Colorado', 'Nevada', 'Michigan', 'Georgia',
      'Tennessee', 'Arizona', 'Montana', 'Kentucky', 'Utah', 'Oregon', 'Missouri', 'New York', 'Pennsylvania',
      'Washington', 'Louisiana', 'Kansas', 'Iowa', 'Wisconsin', 'Virginia', 'Oklahoma', 'Alabama', 'Minnesota',
      'Illinois', 'Idaho', 'Nebraska', 'Wyoming', 'North Carolina', 'South Dakota', 'Arkansas', 'Maine', 'New Mexico'],
    names: { Washington: 'Washington state', Georgia: 'the US state of Georgia' },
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

// Plain-English question for a place name.
const PLURAL = new Set(['The Pyramids of Giza', 'Victoria Falls', 'Iguazu Falls']);
function whereIs(name) {
  const n = name.startsWith('The ') ? 'the ' + name.slice(4) : name;
  return `Where ${PLURAL.has(name) ? 'are' : 'is'} ${n}?`;
}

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
        label: whereIs((content.names && content.names[name]) || name), sub: content.title, sceneId: v.id,
        targets: [{ type: 'poly', rings }], scale: d,
      });
    }
    for (const [name, lon, lat] of content.points) {
      const p = v.project(lon, lat);
      if (!p || p[0] < 0 || p[1] < 0 || p[0] > v.w || p[1] > v.h) throw new Error(`Point ${name} off map ${key}`);
      fixed(cat, {
        label: whereIs(name), sub: content.title, sceneId: v.id,
        targets: [{ type: 'circle', cx: p[0], cy: p[1], r: d * 0.012 }], scale: d,
      });
    }
  }
}

/* --------------------------------------------------------------- diagrams -- */
function addBodyQuestions() {
  const body = D.bodyScene();
  registerScene('body', body);
  const sub = 'The body is facing you, so their left is on your right';
  const list = [
    ['Where is the heart?', 'heart'], ['Where is the liver?', 'liver'], ['Where is the stomach?', 'stomach'],
    ['Where is the appendix?', 'appendix'], ['Where is the spleen?', 'spleen'], ['Where is the pancreas?', 'pancreas'],
    ['Where is the gallbladder?', 'gallbladder'], ['Where are the kidneys?', 'kidneys'], ['Where is the bladder?', 'bladder'],
    ['Where is the thyroid gland?', 'thyroid'], ['Where is their left kneecap?', 'leftKneecap'],
    ['Where is their right elbow?', 'rightElbow'], ['Where is their left wrist?', 'leftWrist'],
    ['Where is their right collarbone?', 'rightCollarbone'], ['Where is the brain?', 'brain'],
  ];
  for (const [label, key] of list) {
    fixed('body', { label, sub, sceneId: 'body', targets: D.BODY_TARGETS[key], scale: diag(body) });
  }

  const teeth = D.teethScene();
  registerScene('teeth', teeth);
  const tlist = [
    ['Find a central incisor', 'central'], ['Find a lateral incisor', 'lateral'], ['Find a canine tooth', 'canine'],
    ['Find a first premolar', 'pm1'], ['Find a second premolar', 'pm2'], ['Find a first molar', 'm1'],
    ['Find a second molar', 'm2'], ['Find a wisdom tooth (third molar)', 'm3'],
  ];
  for (const [label, key] of tlist) {
    fixed('body', { label, sub: 'Upper teeth, front teeth at the top · either side counts', sceneId: 'teeth', targets: teeth.regions[key], scale: diag(teeth) });
  }
}

function addScienceQuestions() {
  const pt = D.periodicScene();
  registerScene('periodic', pt);
  const elements = [
    ['hydrogen', 'H', 1], ['helium', 'He', 2], ['carbon', 'C', 6], ['oxygen', 'O', 8], ['neon', 'Ne', 10],
    ['sodium', 'Na', 11], ['chlorine', 'Cl', 17], ['potassium', 'K', 19], ['calcium', 'Ca', 20], ['iron', 'Fe', 26],
    ['copper', 'Cu', 29], ['silver', 'Ag', 47], ['tin', 'Sn', 50], ['iodine', 'I', 53], ['platinum', 'Pt', 78],
    ['gold', 'Au', 79], ['mercury', 'Hg', 80], ['lead', 'Pb', 82], ['uranium', 'U', 92], ['nitrogen', 'N', 7],
  ];
  for (const [name, sym, z] of elements) {
    fixed('science', { label: `Where is ${name} (${sym})?`, sub: 'Periodic table', sceneId: 'periodic', targets: D.elementTarget(z), scale: diag(pt) });
  }

  const solar = D.solarScene();
  registerScene('solar', solar);
  for (const p of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Uranus', 'Neptune']) {
    fixed('science', { label: `Which planet is ${p}?`, sub: 'The Sun is on the left · sizes not to scale', sceneId: 'solar', targets: solar.regions[p], scale: diag(solar) });
  }

  const nl = 'Number line';
  const lines = [
    ['Where is \u03c0 (pi)?', nl, { min: 0, max: 5, step: 1 }, Math.PI],
    ['Where is \u221a2?', nl, { min: 0, max: 3, step: 1 }, Math.SQRT2],
    ['Where is e (Euler\u2019s number)?', nl, { min: 0, max: 5, step: 1 }, Math.E],
    ['Where is \u221a50?', nl, { min: 0, max: 10, step: 1 }, Math.sqrt(50)],
    ['Where is 3/8?', nl, { min: 0, max: 1, step: 0.25 }, 3 / 8],
    ['Where is 2/3?', nl, { min: 0, max: 1, step: 0.25 }, 2 / 3],
    ['Where is 2\u00b9\u2070?', nl, { min: 0, max: 2000, step: 250 }, 1024],
    ['Where is 15% of 80?', nl, { min: 0, max: 20, step: 5 }, 12],
    ['Where is \u22127 + 4.5?', nl, { min: -5, max: 5, step: 1 }, -2.5],
    ['Where is 17 \u00d7 3?', nl, { min: 0, max: 100, step: 10 }, 51],
    ['At what temperature does water boil at sea level?', 'Scale in \u00b0F (Fahrenheit)', { min: 0, max: 300, step: 50, unit: '\u00b0' }, 212],
    ['At what temperature does water freeze?', 'Scale in \u00b0F (Fahrenheit)', { min: 0, max: 100, step: 10, unit: '\u00b0' }, 32],
    ['What is normal human body temperature?', 'Scale in \u00b0C (Celsius)', { min: 30, max: 45, step: 5, unit: '\u00b0' }, 37],
    ['Where is absolute zero?', 'Scale in \u00b0C (Celsius)', { min: -400, max: 100, step: 100, unit: '\u00b0' }, -273.15],
    ['How fast does sound travel through air at 20 \u00b0C?', 'Scale in metres per second', { min: 0, max: 1000, step: 100 }, 343],
    ['How far is Earth from the Sun, on average?', 'Scale in millions of km', { min: 0, max: 300, step: 50 }, 149.6],
    ['How many bones are in the adult human body?', 'Number line', { min: 0, max: 400, step: 50 }, 206],
    ['How tall is Mount Everest?', 'Scale in metres', { min: 0, max: 12000, step: 1000 }, 8849],
    ['What is the atomic number of gold?', 'Number line', { min: 0, max: 120, step: 10 }, 79],
    ['At what temperature does water boil, in kelvin?', 'Scale in kelvin (K)', { min: 0, max: 500, step: 100 }, 373.15],
  ];
  lines.forEach(([label, sub, spec, value], i) => {
    const sc = D.lineScene(spec);
    const id = 'line-s' + i;
    registerScene(id, sc);
    fixed('science', { label, sub, sceneId: id, targets: D.lineTarget(sc.X, value), scale: 860 });
  });
}

function addHistoryQuestions() {
  const eras = [
    [{ min: 1000, max: 2000, step: 100 }, [
      ['When was the Battle of Hastings?', 1066], ['When was Magna Carta sealed?', 1215],
      ['When did Constantinople fall to the Ottomans?', 1453], ['When did Columbus first reach the Americas?', 1492],
      ['When did Martin Luther publish his 95 Theses?', 1517], ['When was William Shakespeare born?', 1564],
      ['When was the Spanish Armada defeated?', 1588], ['When was the Great Fire of London?', 1666],
      ['When was the US Declaration of Independence adopted?', 1776], ['When was the Bastille stormed?', 1789],
      ['When was the Battle of Waterloo?', 1815], ['When did Darwin publish On the Origin of Species?', 1859],
      ['When was Abraham Lincoln assassinated?', 1865],
    ]],
    [{ min: 1900, max: 2020, step: 10 }, [
      ['When did the Wright brothers make the first powered flight?', 1903], ['When did the Titanic sink?', 1912],
      ['When did World War I begin?', 1914], ['When was the Wall Street Crash?', 1929],
      ['When did World War II end?', 1945], ['When did India gain independence?', 1947],
      ['When was Sputnik 1 launched?', 1957], ['When was JFK assassinated?', 1963],
      ['When was the first Moon landing?', 1969], ['When was the Chernobyl disaster?', 1986],
      ['When did the Berlin Wall fall?', 1989], ['When was Nelson Mandela released from prison?', 1990],
      ['When did the Soviet Union break up?', 1991], ['When did euro notes and coins come into use?', 2002],
      ['When did Facebook launch?', 2004], ['When was the first iPhone released?', 2007],
    ]],
  ];
  eras.forEach(([spec, events], e) => {
    const sc = D.lineScene(spec);
    const id = 'timeline-' + e;
    registerScene(id, sc);
    for (const [label, year] of events) {
      // Centre of the year, so anywhere inside that year counts.
      fixed('history', { label, sub: 'Timeline \u00b7 tap the year', sceneId: id, targets: D.lineTarget(sc.X, year + 0.5), scale: 860 });
    }
  });
}

function addPuzzleQuestions() {
  const piano = D.pianoScene();
  registerScene('piano', piano);
  const notes = [['Find an F\u266f (F sharp) key', 'F#'], ['Find a B\u266d (B flat) key', 'A#'], ['Find an E key', 'E'],
    ['Find a G key', 'G'], ['Find a C\u266f (C sharp) key', 'C#'], ['Find an A key', 'A'],
    ['Find an E\u266d (E flat) key', 'D#'], ['Find a B key', 'B']];
  for (const [label, n] of notes) {
    fixed('puzzles', { label, sub: 'Piano keyboard \u00b7 any octave counts', sceneId: 'piano', targets: piano.regions[n], scale: diag(piano) });
  }

  const chess = D.chessScene();
  registerScene('chess', chess);
  const coords = 'Chessboard \u00b7 columns a\u2013h go left to right, rows 1\u20138 go bottom to top';
  const start = 'Chessboard \u00b7 white\u2019s pieces start on the bottom two rows';
  const sq = [['Where is square e4?', ['e4'], coords], ['Where is square g7?', ['g7'], coords],
    ['Where is square c3?', ['c3'], coords], ['Where is square h1?', ['h1'], coords],
    ['Where does the white king start?', ['e1'], start], ['Where does the black queen start?', ['d8'], start],
    ['Where does a white knight start?', ['b1', 'g1'], start], ['Where does a black bishop start?', ['c8', 'f8'], start]];
  for (const [label, list, sub] of sq) {
    fixed('puzzles', { label, sub, sceneId: 'chess', targets: list.map(D.squareTarget), scale: diag(chess) });
  }

  for (let i = 0; i < 4; i++) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const c = D.clockScene(seed);
        const id = registerScene('gen-' + crypto.randomBytes(6).toString('hex'), c.scene);
        return { label: `Which clock shows ${c.time}?`, sub: 'Clocks', sceneId: id, targets: c.targets, scale: diag(c.scene), generated: true };
      },
    });
  }
  for (const kind of Object.keys(D.SHAPE_PUZZLES)) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const s = D.shapesScene(kind, seed);
        const id = registerScene('gen-' + crypto.randomBytes(6).toString('hex'), s.scene);
        return { label: 'Find ' + s.label[0].toLowerCase() + s.label.slice(1), sub: 'Odd one out \u00b7 only one is different', sceneId: id, targets: s.targets, scale: diag(s.scene), generated: true };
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
