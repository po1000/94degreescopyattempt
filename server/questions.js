'use strict';
const crypto = require('crypto');
const { getMapViews } = require('./scenes/maps');
const D = require('./scenes/diagrams');
const X = require('./scenes/extra');
const INFO = require('./info');
const P2 = require('./scenes/puzzles2');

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
  { id: 'science', name: 'Science & numbers', desc: 'Elements, number lines, measurements' },
  { id: 'space', name: 'Space', desc: 'Planets, distances, space history' },
  { id: 'history', name: 'History', desc: 'Pin the year on a timeline' },
  { id: 'music', name: 'Music', desc: 'Piano, guitar, sheet music, music history' },
  { id: 'sport', name: 'Sport', desc: 'Dartboard, football pitch, tennis court, records' },
  { id: 'tech', name: 'Tech & everyday', desc: 'Keyboard, phone keypad, internet history' },
  { id: 'languages', name: 'Languages', desc: 'Spot a word in another language' },
  { id: 'fashion', name: 'Fashion', desc: 'Spot the right hat or shoe' },
  { id: 'puzzles', name: 'Puzzles', desc: 'Clocks, odd one out, chess, race positions' },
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

// Map questions always say what kind of place you're looking for (country, US state, city, or
// the kind of landmark), without giving away where it is.
const WITH_THE = new Set(['Netherlands', 'United Kingdom', 'Philippines', 'Democratic Republic of the Congo']);
const REGION_QUESTION = { Greenland: 'Where is the island of Greenland?' };
const LANDMARK_QUESTION = {
  'Mount Everest': 'Where is the peak of Mount Everest (a mountain)?',
  'Mount Kilimanjaro': 'Where is the peak of Mount Kilimanjaro (a mountain)?',
  'The Panama Canal': 'Where is the Panama Canal?',
  'The Pyramids of Giza': 'Where are the Pyramids of Giza (ancient monuments)?',
  'Victoria Falls': 'Where is Victoria Falls (a waterfall)?',
  'Iguazu Falls': 'Where is Iguazu Falls (a waterfall)?',
  'The Taj Mahal': 'Where is the Taj Mahal (a monument)?',
  'Machu Picchu': 'Where is Machu Picchu (ancient ruins)?',
  'Cape Horn': 'Where is Cape Horn (a headland)?',
  'The Grand Canyon': 'Where is the Grand Canyon?',
  'Mount Rushmore': 'Where is Mount Rushmore (a carved monument)?',
  'Old Faithful (Yellowstone)': 'Where is Old Faithful (a geyser)?',
};
function regionQuestion(name, isState) {
  if (REGION_QUESTION[name]) return REGION_QUESTION[name];
  if (isState) return `Where is the US state of ${name}?`;
  return `Where is the country of ${WITH_THE.has(name) ? 'the ' + name : name}?`;
}
const placeQuestion = (name) => LANDMARK_QUESTION[name] || `Where is the city of ${name}?`;
const placeAnswer = (name) => (name === 'Old Faithful (Yellowstone)' ? 'Old Faithful (in Yellowstone)' : name);
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

// A set of number-line / timeline questions sharing one category.
// items: [question, subtitle, { min, max, step, unit }, value, answer text]
function addLines(cat, prefix, items, yearMode = false) {
  items.forEach(([label, sub, spec, value, answer], i) => {
    const sc = D.lineScene(spec);
    const id = `${prefix}-${i}`;
    registerScene(id, sc);
    // A year covers the whole year, so aim at its middle.
    fixed(cat, { label, sub, sceneId: id, targets: D.lineTarget(sc.X, yearMode ? value + 0.5 : value), scale: 860, answer: answer || String(value) });
  });
}
const timeline = (spec, events) => events.map(([q, year]) => [q, 'Timeline \u00b7 tap the year', spec, year, String(year)]);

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
      const shown = (content.names && content.names[name]) || name;
      fixed(cat, {
        label: regionQuestion(shown, key === 'usa'), sub: content.title, sceneId: v.id,
        targets: [{ type: 'poly', rings }], scale: d, answer: shown[0].toUpperCase() + shown.slice(1),
        info: (key === 'usa' ? INFO.STATE : INFO.COUNTRY)[name],
      });
    }
    for (const [name, lon, lat] of content.points) {
      const p = v.project(lon, lat);
      if (!p || p[0] < 0 || p[1] < 0 || p[0] > v.w || p[1] > v.h) throw new Error(`Point ${name} off map ${key}`);
      fixed(cat, {
        label: placeQuestion(name), sub: content.title, sceneId: v.id,
        targets: [{ type: 'circle', cx: p[0], cy: p[1], r: d * 0.012 }], scale: d, answer: placeAnswer(name),
        info: INFO.PLACE[name] || INFO.CITY[name],
      });
    }
  }
}

/* ------------------------------------------------------------ body ---- */
function addBodyQuestions() {
  const body = D.bodyScene();
  registerScene('body', body);
  const sub = 'The body is facing you, so their left is on your right';
  const list = [
    ['Where is the heart?', 'heart', 'The heart (centre-left of the chest)'], ['Where is the liver?', 'liver', 'The liver (upper right of the belly)'],
    ['Where is the stomach?', 'stomach', 'The stomach (upper left of the belly)'], ['Where is the appendix?', 'appendix', 'The appendix (lower right of the belly)'],
    ['Where is the spleen?', 'spleen', 'The spleen (upper left, behind the stomach)'], ['Where is the pancreas?', 'pancreas', 'The pancreas (behind the stomach)'],
    ['Where is the gallbladder?', 'gallbladder', 'The gallbladder (under the liver)'], ['Where are the kidneys?', 'kidneys', 'The kidneys (either side, at the back)'],
    ['Where is the bladder?', 'bladder', 'The bladder (low in the pelvis)'], ['Where is the thyroid gland?', 'thyroid', 'The thyroid (front of the neck)'],
    ['Where is their left kneecap?', 'leftKneecap', 'Their left kneecap (on your right)'], ['Where is their right elbow?', 'rightElbow', 'Their right elbow (on your left)'],
    ['Where is their left wrist?', 'leftWrist', 'Their left wrist (on your right)'], ['Where is their right collarbone?', 'rightCollarbone', 'Their right collarbone (on your left)'],
    ['Where is the brain?', 'brain', 'The brain'],
  ];
  for (const [label, key, answer] of list) {
    fixed('body', { label, sub, sceneId: 'body', targets: D.BODY_TARGETS[key], scale: diag(body), answer });
  }

  const teeth = D.teethScene();
  registerScene('teeth', teeth);
  const tlist = [
    ['Find a central incisor', 'central', 'Central incisors: the two front teeth'], ['Find a lateral incisor', 'lateral', 'Lateral incisors: next to the front teeth'],
    ['Find a canine tooth', 'canine', 'Canines: 3rd tooth from the middle'], ['Find a first premolar', 'pm1', 'First premolars: 4th tooth from the middle'],
    ['Find a second premolar', 'pm2', 'Second premolars: 5th tooth from the middle'], ['Find a first molar', 'm1', 'First molars: 6th tooth from the middle'],
    ['Find a second molar', 'm2', 'Second molars: 7th tooth from the middle'], ['Find a wisdom tooth (third molar)', 'm3', 'Wisdom teeth: the very back teeth'],
  ];
  for (const [label, key, answer] of tlist) {
    fixed('body', { label, sub: 'Upper teeth, front teeth at the top \u00b7 either side counts', sceneId: 'teeth', targets: teeth.regions[key], scale: diag(teeth), answer });
  }
}

/* --------------------------------------------------------- science ---- */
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
    const { row, col } = D.elementCell(z);
    const where = row === 7.4 ? 'lanthanide row' : row === 8.4 ? 'actinide row' : `period ${row + 1}, group ${col + 1}`;
    const Name = name[0].toUpperCase() + name.slice(1);
    fixed('science', { label: `Where is ${name} (${sym})?`, sub: 'Periodic table', sceneId: 'periodic', targets: D.elementTarget(z), scale: diag(pt), answer: `${Name} (${sym}): atomic number ${z}, ${where}` });
  }

  const nl = 'Number line';
  addLines('science', 'line-s', [
    ['Where is \u03c0 (pi)?', nl, { min: 0, max: 5, step: 1 }, Math.PI, '\u03c0 \u2248 3.14'],
    ['Where is \u221a2?', nl, { min: 0, max: 3, step: 1 }, Math.SQRT2, '\u221a2 \u2248 1.41'],
    ['Where is e (Euler\u2019s number)?', nl, { min: 0, max: 5, step: 1 }, Math.E, 'e \u2248 2.72'],
    ['Where is \u221a50?', nl, { min: 0, max: 10, step: 1 }, Math.sqrt(50), '\u221a50 \u2248 7.07'],
    ['Where is 3/8?', nl, { min: 0, max: 1, step: 0.25 }, 3 / 8, '3/8 = 0.375'],
    ['Where is 2/3?', nl, { min: 0, max: 1, step: 0.25 }, 2 / 3, '2/3 \u2248 0.667'],
    ['Where is 2\u00b9\u2070?', nl, { min: 0, max: 2000, step: 250 }, 1024, '2\u00b9\u2070 = 1,024'],
    ['Where is 15% of 80?', nl, { min: 0, max: 20, step: 5 }, 12, '15% of 80 = 12'],
    ['Where is \u22127 + 4.5?', nl, { min: -5, max: 5, step: 1 }, -2.5, '\u22127 + 4.5 = \u22122.5'],
    ['Where is 17 \u00d7 3?', nl, { min: 0, max: 100, step: 10 }, 51, '17 \u00d7 3 = 51'],
    ['At what temperature does water boil at sea level?', 'Scale in \u00b0F (Fahrenheit)', { min: 0, max: 300, step: 50, unit: '\u00b0' }, 212, '212 \u00b0F'],
    ['At what temperature does water freeze?', 'Scale in \u00b0F (Fahrenheit)', { min: 0, max: 100, step: 10, unit: '\u00b0' }, 32, '32 \u00b0F'],
    ['What is normal human body temperature?', 'Scale in \u00b0C (Celsius)', { min: 30, max: 45, step: 5, unit: '\u00b0' }, 37, 'About 37 \u00b0C'],
    ['Where is absolute zero?', 'Scale in \u00b0C (Celsius)', { min: -400, max: 100, step: 100, unit: '\u00b0' }, -273.15, '\u2212273.15 \u00b0C'],
    ['How fast does sound travel through air at 20 \u00b0C?', 'Scale in metres per second', { min: 0, max: 1000, step: 100 }, 343, 'About 343 metres per second'],
    ['How many bones are in the adult human body?', nl, { min: 0, max: 400, step: 50 }, 206, '206 bones'],
    ['How tall is Mount Everest?', 'Scale in metres', { min: 0, max: 12000, step: 1000 }, 8849, '8,849 metres'],
    ['What is the atomic number of gold?', nl, { min: 0, max: 120, step: 10 }, 79, '79'],
    ['At what temperature does water boil, in kelvin?', 'Scale in kelvin (K)', { min: 0, max: 500, step: 100 }, 373.15, '373.15 K (100 \u00b0C)'],
  ]);
}

/* ----------------------------------------------------------- space ---- */
function addSpaceQuestions() {
  const solar = D.solarScene();
  registerScene('solar', solar);
  ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'].forEach((p, i) => {
    if (p === 'Saturn') return; // the rings give it away
    fixed('space', { label: `Which planet is ${p}?`, sub: 'The Sun is on the left \u00b7 sizes not to scale', sceneId: 'solar', targets: solar.regions[p], scale: diag(solar), answer: `${p}: the ${ord(i + 1)} planet from the Sun` });
  });
  addLines('space', 'line-space', [
    ['How long does sunlight take to reach Earth?', 'Scale in minutes', { min: 0, max: 20, step: 5 }, 8.3, 'About 8.3 minutes'],
    ['How far is the Moon from Earth, on average?', 'Scale in thousands of km', { min: 0, max: 1000, step: 100 }, 384.4, 'About 384,400 km'],
    ['How far is Earth from the Sun, on average?', 'Scale in millions of km', { min: 0, max: 300, step: 50 }, 149.6, 'About 149.6 million km'],
    ['How many Earth days is one year on Mars?', 'Scale in Earth days', { min: 0, max: 1000, step: 100 }, 687, 'About 687 Earth days'],
    ['How hot is the surface of the Sun?', 'Scale in \u00b0C', { min: 0, max: 10000, step: 1000, unit: '\u00b0' }, 5500, 'About 5,500 \u00b0C'],
    ['How wide is Earth (its diameter)?', 'Scale in km', { min: 0, max: 20000, step: 2500 }, 12742, 'About 12,742 km'],
    ['How fast does light travel?', 'Scale in thousands of km per second', { min: 0, max: 500, step: 100 }, 299.8, 'About 300,000 km per second'],
  ]);
  addLines('space', 'timeline-space', timeline({ min: 1950, max: 2030, step: 10 }, [
    ['When did Yuri Gagarin become the first person in space?', 1961], ['When did Valentina Tereshkova become the first woman in space?', 1963],
    ['When did Apollo 13 have its famous emergency?', 1970], ['When was Voyager 1 launched?', 1977],
    ['When did the first Space Shuttle launch?', 1981], ['When did Halley\u2019s Comet last pass close to Earth?', 1986],
    ['When was the Hubble Space Telescope launched?', 1990], ['When did the first crew move into the International Space Station?', 2000],
    ['When was Pluto reclassified as a dwarf planet?', 2006], ['When did the Curiosity rover land on Mars?', 2012],
    ['When was the first photo of a black hole released?', 2019], ['When was the James Webb Space Telescope launched?', 2021],
  ]), true);
}

/* --------------------------------------------------------- history ---- */
function addHistoryQuestions() {
  addLines('history', 'timeline-0', timeline({ min: 1000, max: 2000, step: 100 }, [
    ['When was the Battle of Hastings?', 1066], ['When was Magna Carta sealed?', 1215],
    ['When did Constantinople fall to the Ottomans?', 1453], ['When did Columbus first reach the Americas?', 1492],
    ['When did Martin Luther publish his 95 Theses?', 1517], ['When was William Shakespeare born?', 1564],
    ['When was the Spanish Armada defeated?', 1588], ['When was the Great Fire of London?', 1666],
    ['When was the US Declaration of Independence adopted?', 1776], ['When was the Bastille stormed?', 1789],
    ['When was the Battle of Waterloo?', 1815], ['When did Darwin publish On the Origin of Species?', 1859],
    ['When was Abraham Lincoln assassinated?', 1865],
  ]), true);
  addLines('history', 'timeline-1', timeline({ min: 1900, max: 2020, step: 10 }, [
    ['When did the Wright brothers make the first powered flight?', 1903], ['When did the Titanic sink?', 1912],
    ['When did World War I begin?', 1914], ['When was the Wall Street Crash?', 1929],
    ['When did World War II end?', 1945], ['When did India gain independence?', 1947],
    ['When was Sputnik 1 launched?', 1957], ['When was JFK assassinated?', 1963],
    ['When was the first Moon landing?', 1969], ['When was the Chernobyl disaster?', 1986],
    ['When did the Berlin Wall fall?', 1989], ['When was Nelson Mandela released from prison?', 1990],
    ['When did the Soviet Union break up?', 1991], ['When did euro notes and coins come into use?', 2002],
    ['When did Facebook launch?', 2004], ['When was the first iPhone released?', 2007],
  ]), true);
}

/* ----------------------------------------------------------- music ---- */
function addMusicQuestions() {
  const piano = D.pianoScene();
  registerScene('piano', piano);
  const notes = [
    ['Find an F\u266f (F sharp) note', 'F#', 'F\u266f: the black key just right of F (also called G\u266d)'],
    ['Find a B\u266d (B flat) note', 'A#', 'B\u266d: the black key just left of B (also called A\u266f)'],
    ['Find an E note', 'E', 'E: the white key just right of the pair of black keys'],
    ['Find a G note', 'G', 'G: the white key after F, inside the group of three black keys'],
    ['Find a C\u266f (C sharp) note', 'C#', 'C\u266f: the first black key of each pair (also called D\u266d)'],
    ['Find an A note', 'A', 'A: the white key between the 2nd and 3rd of the three black keys'],
    ['Find an E\u266d (E flat) note', 'D#', 'E\u266d: the second black key of each pair (also called D\u266f)'],
    ['Find a B note', 'B', 'B: the white key just right of the group of three black keys'],
  ];
  for (const [label, n, answer] of notes) {
    fixed('music', { label, sub: 'Piano keyboard \u00b7 any octave counts', sceneId: 'piano', targets: piano.regions[n], scale: diag(piano), answer });
  }

  const guitar = X.guitarScene();
  registerScene('guitar', guitar);
  const strings = [['low E', 'E', 'A'], ['low E', 'E', 'B'], ['low E', 'E', 'G'], ['A', 'A', 'D'], ['A', 'A', 'E'],
    ['D', 'D', 'G'], ['G', 'G', 'B'], ['B', 'B', 'E'], ['high E', 'E', 'E']];
  for (const [sname, open, note] of strings) {
    const f = X.fretFor(open, note);
    const label = note === open ? `On the ${sname} string, which fret plays the same note an octave higher?` : `On the ${sname} string, which fret plays ${/^[AE]/.test(note) ? 'an' : 'a'} ${note}?`;
    fixed('music', { label, sub: 'One guitar string \u00b7 the nut (top of the neck) is on the left', sceneId: 'guitar', targets: guitar.regions[f], scale: diag(guitar), answer: `The ${ord(f)} fret` });
  }

  const staff = X.staffScene();
  registerScene('staff', staff);
  const staffNotes = [['C4', 'Middle C (C4): the ledger line just below the staff'], ['D4', 'D4: just below the bottom line'],
    ['G4', 'G4: the second line from the bottom'], ['A4', 'A4: the second space from the bottom'], ['B4', 'B4: the middle line'],
    ['E5', 'E5: the top space'], ['F5', 'F5: the top line']];
  for (const [n, answer] of staffNotes) {
    fixed('music', { label: n === 'C4' ? 'Where does middle C go?' : `Where does ${n} go?`, sub: 'Treble clef staff \u00b7 middle C is C4, then D4 E4 F4 G4 A4 B4 C5\u2026', sceneId: 'staff', targets: X.staffTarget(n), scale: 330, answer });
  }

  addLines('music', 'timeline-music', timeline({ min: 1650, max: 1900, step: 25 }, [
    ['When was Johann Sebastian Bach born?', 1685], ['When was Vivaldi\u2019s The Four Seasons published?', 1725],
    ['When was Handel\u2019s Messiah first performed?', 1742], ['When was Mozart born?', 1756],
    ['When was Beethoven born?', 1770], ['When did Mozart die?', 1791], ['When was Chopin born?', 1810],
    ['When was Beethoven\u2019s 9th Symphony first performed?', 1824], ['When was Tchaikovsky\u2019s The Nutcracker first performed?', 1892],
  ]), true);
  addLines('music', 'timeline-pop', timeline({ min: 1950, max: 2020, step: 10 }, [
    ['When did Elvis release his first single, That\u2019s All Right?', 1954], ['When did The Beatles release their first album?', 1963],
    ['When was the Woodstock festival?', 1969], ['When was Queen\u2019s Bohemian Rhapsody released?', 1975],
    ['When did MTV launch?', 1981], ['When was Michael Jackson\u2019s Thriller released?', 1982], ['When was Live Aid?', 1985],
    ['When was Nirvana\u2019s Nevermind released?', 1991], ['When was the first iPod released?', 2001], ['When did Spotify launch?', 2008],
  ]), true);
  addLines('music', 'line-music', [
    ['How many keys does a standard piano have?', 'Number line', { min: 0, max: 120, step: 10 }, 88, '88 keys'],
    ['What pitch is concert A (the A above middle C)?', 'Scale in hertz (Hz)', { min: 0, max: 1000, step: 100 }, 440, '440 Hz'],
    ['How many semitones are in an octave?', 'Number line', { min: 0, max: 20, step: 5 }, 12, '12 semitones'],
    ['How many strings does a violin have?', 'Number line', { min: 0, max: 10, step: 1 }, 4, '4 strings'],
    ['How many strings does a concert (pedal) harp have?', 'Number line', { min: 0, max: 100, step: 10 }, 47, '47 strings'],
    ['How many beats are in a bar of 3/4 time?', 'Number line', { min: 0, max: 8, step: 1 }, 3, '3 beats'],
  ]);
}

/* ----------------------------------------------------------- sport ---- */
function addSportQuestions() {
  const dart = X.dartScene();
  registerScene('darts', dart);
  const dq = [['Where is the bullseye?', 'bull', 0, 'The bullseye: the tiny centre circle (50 points)'],
    ['Where is the outer bull (25 points)?', 'outerBull', 0, 'The outer bull: the ring around the bullseye'],
    ['Where is treble 20?', 'treble', 20, 'Treble 20: inner ring, at the top'], ['Where is double 20?', 'double', 20, 'Double 20: outer ring, at the top'],
    ['Where is treble 19?', 'treble', 19, 'Treble 19: inner ring, bottom left of the 3'], ['Where is double 16?', 'double', 16, 'Double 16: outer ring, left of the 3, below the 8'],
    ['Where is the number 3 segment?', 'segment', 3, 'The 3: straight down at the bottom'], ['Where is the number 6 segment?', 'segment', 6, 'The 6: straight out to the right'],
    ['Where is the number 11 segment?', 'segment', 11, 'The 11: straight out to the left']];
  for (const [label, kind, n, answer] of dq) {
    fixed('sport', { label, sub: 'Dartboard \u00b7 standard layout', sceneId: 'darts', targets: X.dartTarget(kind, n), scale: diag(dart), answer });
  }

  const pitch = X.footballScene();
  registerScene('football', pitch);
  const fq = [['Where is a penalty spot?', 'penaltySpot', 'Penalty spot: 11 m out from the middle of each goal'],
    ['Where is the centre spot?', 'centreSpot', 'The centre spot, in the middle of the pitch'],
    ['Where is a six-yard box (goal area)?', 'sixYardBox', 'The small box right in front of each goal'],
    ['Where is an 18-yard box (penalty area)?', 'penaltyBox', 'The big box in front of each goal'],
    ['Where is the halfway line?', 'halfway', 'The halfway line, through the centre circle'],
    ['Where is a corner arc?', 'corner', 'The little quarter-circles in each corner'],
    ['Where is a \u201cD\u201d (penalty arc)?', 'arc', 'The D: the arc on the edge of each penalty area']];
  for (const [label, kind, answer] of fq) {
    fixed('sport', { label, sub: 'Football (soccer) pitch', sceneId: 'football', targets: X.footballTarget(kind), scale: diag(pitch), answer });
  }

  const court = X.tennisScene();
  registerScene('tennis', court);
  const tq = [['Where is a service box?', 'serviceBox', 'The four boxes either side of the net'],
    ['Where are the tramlines (doubles alleys)?', 'tramlines', 'The two narrow strips along the long sides'],
    ['Where is the net?', 'net', 'The net, across the middle'], ['Where is a baseline?', 'baseline', 'The baselines, at each end of the court'],
    ['Where is \u201cno man\u2019s land\u201d?', 'backcourt', 'Between the service line and the baseline']];
  for (const [label, kind, answer] of tq) {
    fixed('sport', { label, sub: 'Tennis court, seen from above', sceneId: 'tennis', targets: X.tennisTarget(kind), scale: diag(court), answer });
  }

  addLines('sport', 'timeline-sport', timeline({ min: 1850, max: 2020, step: 10 }, [
    ['When was the first Wimbledon championship?', 1877], ['When were the first modern Olympic Games?', 1896],
    ['When was the first Tour de France?', 1903], ['When was the first FIFA World Cup?', 1930],
    ['When did Jesse Owens win four Olympic golds in Berlin?', 1936], ['When did Roger Bannister run the first sub-4-minute mile?', 1954],
    ['When did England win the FIFA World Cup?', 1966], ['When was the first Super Bowl?', 1967],
    ['When was the first Rugby World Cup?', 1987], ['When did Michael Phelps win 8 golds at one Olympics?', 2008],
    ['When did Usain Bolt set the 100 m world record of 9.58 s?', 2009],
  ]), true);
  addLines('sport', 'line-sport', [
    ['How long is a marathon?', 'Scale in km', { min: 0, max: 60, step: 10 }, 42.195, '42.195 km'],
    ['How high is a basketball hoop?', 'Scale in feet', { min: 0, max: 20, step: 5 }, 10, '10 feet (3.05 m)'],
    ['How long is a cricket pitch?', 'Scale in yards', { min: 0, max: 40, step: 5 }, 22, '22 yards'],
    ['What is the maximum break in snooker?', 'Number line', { min: 0, max: 200, step: 50 }, 147, '147'],
    ['How many players does a rugby union team have on the pitch?', 'Number line', { min: 0, max: 20, step: 5 }, 15, '15 players'],
    ['How long is an Olympic swimming pool?', 'Scale in metres', { min: 0, max: 100, step: 10 }, 50, '50 metres'],
    ['How high is a tennis net in the middle?', 'Scale in cm', { min: 0, max: 200, step: 50 }, 91.4, '91.4 cm (3 feet)'],
  ]);
}

/* ------------------------------------------------- tech & everyday ---- */
function addTechQuestions() {
  const kb = X.keyboardScene();
  registerScene('keyboard', kb);
  const keys = [['Q', 'Q: top letter row, far left'], ['P', 'P: top letter row, far right'], ['J', 'J: middle letter row, under U'],
    ['M', 'M: bottom letter row, right of N'], ['Z', 'Z: bottom letter row, far left'], ['G', 'G: middle letter row, centre'],
    ['K', 'K: middle letter row, right of J'], ['V', 'V: bottom letter row, between C and B'], ['7', '7: number row, between 6 and 8']];
  for (const [k, answer] of keys) {
    fixed('tech', { label: `Where is the ${/^\d$/.test(k) ? 'number' : 'letter'} ${k}?`, sub: 'Computer keyboard (US layout) \u00b7 no labels', sceneId: 'keyboard', targets: X.keyTarget(kb, k), scale: diag(kb), answer });
  }
  for (const [label, k, answer] of [['Where is the Enter key?', 'Enter', 'Enter: right end of the middle letter row'],
    ['Where is the Tab key?', 'Tab', 'Tab: left end of the top letter row'], ['Where is the space bar?', 'Space', 'The long key at the bottom'],
    ['Where is the Backspace key?', 'Backspace', 'Backspace: right end of the number row'], ['Where is Caps Lock?', 'Caps Lock', 'Caps Lock: left end of the middle letter row']]) {
    fixed('tech', { label, sub: 'Computer keyboard (US layout) \u00b7 no labels', sceneId: 'keyboard', targets: X.keyTarget(kb, k), scale: diag(kb), answer });
  }

  const pad = X.keypadScene();
  registerScene('keypad', pad);
  for (const [label, k, answer] of [['Which key has the letters PQRS?', '7', '7 (PQRS)'], ['Which key has the letters WXYZ?', '9', '9 (WXYZ)'],
    ['Which key has the letters JKL?', '5', '5 (JKL)'], ['Which key has the letters ABC?', '2', '2 (ABC)'],
    ['Which key has the letters TUV?', '8', '8 (TUV)'], ['Where is the # (hash) key?', '#', '#: bottom right'], ['Where is the 0 key?', '0', '0: bottom middle']]) {
    fixed('tech', { label, sub: 'Phone keypad \u00b7 no labels', sceneId: 'keypad', targets: X.keypadTarget(pad, k), scale: diag(pad), answer });
  }

  addLines('tech', 'timeline-tech', timeline({ min: 1960, max: 2030, step: 10 }, [
    ['When was the first email sent?', 1971], ['When did the first Apple Macintosh go on sale?', 1984],
    ['When did the World Wide Web go public?', 1991], ['When was the first text message (SMS) sent?', 1992],
    ['When was Amazon founded?', 1994], ['When was Google founded?', 1998], ['When did Wikipedia launch?', 2001],
    ['When did YouTube launch?', 2005], ['When did Twitter launch?', 2006], ['When was Bitcoin launched?', 2009],
    ['When did Instagram launch?', 2010], ['When was ChatGPT released?', 2022],
  ]), true);
}

/* ------------------------------------- languages, fashion and races ---- */
const genId = () => 'gen-' + crypto.randomBytes(6).toString('hex');
const ITEM_FACTS = {
  'top hat': 'Top hats were high fashion for men in the 1800s; Abraham Lincoln famously wore one.',
  'baseball cap': 'The peak was added to keep the sun out of baseball players\u2019 eyes.',
  'cowboy hat': 'Its wide brim shades the face from sun and rain. John B. Stetson\u2019s design from the 1860s made it famous.',
  beanie: 'A close-fitting knitted hat; the fluffy ball on top is called a pom-pom (or bobble).',
  beret: 'A soft, round, flat hat traditionally linked with France and the Basque Country.',
  "chef's hat": 'A chef\u2019s tall white hat is called a toque. Legend says its pleats showed how many ways a chef could cook an egg.',
  'party hat': 'Cone-shaped party hats are a classic at birthday parties.',
  crown: 'The British Imperial State Crown is set with more than 2,800 diamonds.',
  'graduation cap': 'Its flat square top is called a mortarboard, after the board builders use to hold mortar.',
  'witch hat': 'The tall, pointed black hat has been linked with witches in pictures and stories for centuries.',
  'hard hat': 'Hard hats protect workers on building sites; one of the first, the \u201cHard Boiled Hat\u201d, was made in 1919.',
  'bowler hat': 'Designed in London in 1849 as a tough hat for gamekeepers that low branches couldn\u2019t knock off.',
  fez: 'A red felt hat with a tassel, named after the city of Fez in Morocco.',
  'Santa hat': 'Red with white fur trim and a bobble, just like Father Christmas wears.',
  trainer: 'Called trainers in the UK and sneakers in the US, because their rubber soles let you walk quietly.',
  'high heel': 'High heels were first worn by men, including Persian horse riders, to keep their feet in the stirrups.',
  'cowboy boot': 'The pointed toe slips easily into a stirrup and the angled heel stops the foot sliding through.',
  'wellington boot': 'Named after the Duke of Wellington, who had a style of leather boot made for him in the early 1800s.',
  'flip-flop': 'Named after the slapping sound they make when you walk.',
  'ice skate': 'The blade has a groove ground into it, giving two sharp edges that grip the ice.',
  'roller skate': 'Four-wheel \u201cquad\u201d roller skates that could turn were patented by James Plimpton in 1863.',
  'football boot': 'The studs underneath grip the grass so players don\u2019t slip.',
  'ballet shoe': 'Pointe shoes have a stiff box at the toe so dancers can balance on the tips of their toes.',
};
const PLACE_WORDS = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];

function addGeneratedPuzzles() {
  // Languages: find "thank you" / "hello" in one language among many.
  for (const [concept, list] of Object.entries(P2.WORDS)) {
    for (const [lang] of list) {
      bank.push({
        cat: 'languages',
        make(seed) {
          const c = P2.wordCloudScene(concept, lang, seed);
          const id = registerScene(genId(), c.scene);
          const said = c.said ? ` (said \u201c${c.said}\u201d)` : '';
          return {
            label: `Find \u201c${concept}\u201d in ${lang}`, sub: 'Word cloud \u00b7 some words are sideways or upside down',
            sceneId: id, targets: c.targets, scale: Math.hypot(c.scene.w, c.scene.h), generated: true,
            answer: c.word + said, info: `In ${lang}, \u201c${concept}\u201d is ${c.word}${said}.`,
          };
        },
      });
    }
  }
  // Fashion: one of the requested hat or shoe among a crowd of others.
  for (const [set, noun] of [[P2.HATS, 'Hats'], [P2.SHOES, 'Shoes']]) {
    for (const kind of Object.keys(set)) {
      bank.push({
        cat: 'fashion',
        make(seed) {
          const c = P2.lineupScene(set, kind, seed);
          const id = registerScene(genId(), c.scene);
          return {
            label: `Find the ${kind}`, sub: `${noun} \u00b7 there\u2019s exactly one`, sceneId: id, targets: c.targets,
            scale: Math.hypot(c.scene.w, c.scene.h), generated: true, answer: `The ${kind}`, info: ITEM_FACTS[kind],
          };
        },
      });
    }
  }
  // Race positions.
  for (let rank = 2; rank <= 6; rank++) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const c = P2.raceScene(rank, seed);
        const id = registerScene(genId(), c.scene);
        return {
          label: `Which car is in ${PLACE_WORDS[rank]} place?`, sub: 'Race \u00b7 cars drive the way the arrows point \u00b7 everyone is on their first lap',
          sceneId: id, targets: c.targets, scale: Math.hypot(c.scene.w, c.scene.h), generated: true,
          answer: `The car in ${PLACE_WORDS[rank]} place`,
          info: 'Find 1st by following the arrows to the car closest to the chequered finish line, then count backwards: 1st, 2nd, 3rd\u2026',
        };
      },
    });
  }
}

/* --------------------------------------------------------- puzzles ---- */
function addPuzzleQuestions() {
  const chess = D.chessScene();
  registerScene('chess', chess);
  const coords = 'Chessboard \u00b7 columns a\u2013h go left to right, rows 1\u20138 go bottom to top';
  const start = 'Chessboard \u00b7 white\u2019s pieces start on the bottom two rows';
  const sq = [['Where is square e4?', ['e4'], coords], ['Where is square g7?', ['g7'], coords],
    ['Where is square c3?', ['c3'], coords], ['Where is square h1?', ['h1'], coords],
    ['Where does the white king start?', ['e1'], start], ['Where does the black queen start?', ['d8'], start],
    ['Where does a white knight start?', ['b1', 'g1'], start], ['Where does a black bishop start?', ['c8', 'f8'], start]];
  for (const [label, list, sub] of sq) {
    fixed('puzzles', { label, sub, sceneId: 'chess', targets: list.map(D.squareTarget), scale: diag(chess), answer: list.join(' or ') });
  }

  for (let i = 0; i < 4; i++) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const c = D.clockScene(seed);
        const id = registerScene('gen-' + crypto.randomBytes(6).toString('hex'), c.scene);
        return { label: `Which clock shows ${c.time}?`, sub: 'Clocks', sceneId: id, targets: c.targets, scale: diag(c.scene), generated: true, answer: `The clock showing ${c.time}`, info: INFO.clockInfo(c.time) };
      },
    });
  }
  for (const kind of Object.keys(D.SHAPE_PUZZLES)) {
    bank.push({
      cat: 'puzzles',
      make(seed) {
        const s = D.shapesScene(kind, seed);
        const id = registerScene('gen-' + crypto.randomBytes(6).toString('hex'), s.scene);
        return { label: 'Find ' + s.label[0].toLowerCase() + s.label.slice(1), sub: 'Odd one out \u00b7 only one is different', sceneId: id, targets: s.targets, scale: diag(s.scene), generated: true, answer: s.label, info: INFO.SHAPE[s.label] };
      },
    });
  }
}

addMapQuestions();
addBodyQuestions();
addScienceQuestions();
addSpaceQuestions();
addHistoryQuestions();
addMusicQuestions();
addSportQuestions();
addTechQuestions();
addPuzzleQuestions();
addGeneratedPuzzles();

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
    const topic = CATEGORIES.find((c) => c.id === entry.cat);
    out.push({ ...q, info: q.info || INFO.LABEL[q.label] || '', cat: entry.cat, topic: topic ? topic.name : '', w: s.w, h: s.h });
  }
  return out;
}

module.exports = { CATEGORIES, countByCategory, pickQuestions, getSceneJson, dropScene, _bank: bank, _scenes: scenes };
