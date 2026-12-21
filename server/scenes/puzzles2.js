'use strict';
// Generated puzzles: language word clouds, hats & shoes, and race positions.
// Every builder takes a seed, so each game gets a fresh layout.
const INK = '#2b2233';
const r1 = (n) => Math.round(n * 10) / 10;
const escXml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (R, arr) => arr[Math.floor(R() * arr.length)];
function shuffled(R, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ------------------------------------------------------- language clouds -- */
// [language, word, how it's said (for non-Latin scripts)]
// Each word appears for only one language in a list, so every answer is unique.
const WORDS = {
  'thank you': [
    ['English', 'thank you'], ['French', 'merci'], ['Spanish', 'gracias'], ['Italian', 'grazie'], ['German', 'danke'],
    ['Portuguese', 'obrigado'], ['Dutch', 'dank je'], ['Swedish', 'tack'], ['Danish', 'tak'], ['Norwegian', 'takk'],
    ['Finnish', 'kiitos'], ['Polish', 'dzi\u0119kuj\u0119'], ['Czech', 'd\u011bkuji'], ['Hungarian', 'k\u00f6sz\u00f6n\u00f6m'],
    ['Turkish', 'te\u015fekk\u00fcrler'], ['Russian', '\u0441\u043f\u0430\u0441\u0438\u0431\u043e', 'spasibo'],
    ['Greek', '\u03b5\u03c5\u03c7\u03b1\u03c1\u03b9\u03c3\u03c4\u03ce', 'efcharist\u00f3'], ['Japanese', '\u3042\u308a\u304c\u3068\u3046', 'arigat\u014d'],
    ['Korean', '\uac10\uc0ac\ud569\ub2c8\ub2e4', 'gamsahamnida'], ['Mandarin Chinese', '\u8c22\u8c22', 'xi\u00e8xie'],
    ['Hindi', '\u0927\u0928\u094d\u092f\u0935\u093e\u0926', 'dhanyav\u0101d'], ['Arabic', '\u0634\u0643\u0631\u0627', 'shukran'],
    ['Hebrew', '\u05ea\u05d5\u05d3\u05d4', 'toda'], ['Swahili', 'asante'], ['Welsh', 'diolch'], ['Indonesian', 'terima kasih'],
    ['Vietnamese', 'c\u1ea3m \u01a1n'], ['Thai', '\u0e02\u0e2d\u0e1a\u0e04\u0e38\u0e13', 'khop khun'], ['Hawaiian', 'mahalo'],
    ['Zulu', 'ngiyabonga'], ['Lithuanian', 'a\u010di\u016b'], ['Romanian', 'mul\u021bumesc'], ['Croatian', 'hvala'],
    ['Latvian', 'paldies'], ['Estonian', 'ait\u00e4h'], ['Tagalog', 'salamat'], ['Catalan', 'gr\u00e0cies'],
    ['Basque', 'eskerrik asko'], ['Ukrainian', '\u0434\u044f\u043a\u0443\u044e', 'dyakuyu'], ['Esperanto', 'dankon'], ['Afrikaans', 'dankie'],
  ],
  hello: [
    ['English', 'hello'], ['French', 'bonjour'], ['Spanish', 'hola'], ['Italian', 'ciao'], ['German', 'hallo'],
    ['Portuguese', 'ol\u00e1'], ['Dutch', 'hoi'], ['Swedish', 'hej'], ['Finnish', 'hei'], ['Polish', 'cze\u015b\u0107'],
    ['Czech', 'ahoj'], ['Hungarian', 'szia'], ['Turkish', 'merhaba'], ['Russian', '\u043f\u0440\u0438\u0432\u0435\u0442', 'privet'],
    ['Greek', '\u03b3\u03b5\u03b9\u03b1 \u03c3\u03bf\u03c5', 'yia sou'], ['Japanese', '\u3053\u3093\u306b\u3061\u306f', 'konnichiwa'],
    ['Korean', '\uc548\ub155\ud558\uc138\uc694', 'annyeonghaseyo'], ['Mandarin Chinese', '\u4f60\u597d', 'n\u01d0 h\u01ceo'],
    ['Hindi', '\u0928\u092e\u0938\u094d\u0924\u0947', 'namaste'], ['Arabic', '\u0645\u0631\u062d\u0628\u0627', 'marhaban'],
    ['Hebrew', '\u05e9\u05dc\u05d5\u05dd', 'shalom'], ['Swahili', 'jambo'], ['Hawaiian', 'aloha'], ['Indonesian', 'halo'],
    ['Vietnamese', 'xin ch\u00e0o'], ['Thai', '\u0e2a\u0e27\u0e31\u0e2a\u0e14\u0e35', 'sawatdee'], ['Irish', 'dia duit'],
    ['Zulu', 'sawubona'], ['M\u0101ori', 'kia ora'], ['Icelandic', 'hall\u00f3'], ['Estonian', 'tere'], ['Romanian', 'bun\u0103'],
    ['Tagalog', 'kumusta'], ['Ukrainian', '\u043f\u0440\u0438\u0432\u0456\u0442', 'pryvit'], ['Esperanto', 'saluton'],
    ['Latvian', 'sveiki'], ['Lithuanian', 'labas'], ['Croatian', 'bok'],
  ],
};

// Rough width of a word in a bold rounded font, as a multiple of the font size.
function wordWidth(word, fs) {
  let w = 0;
  for (const ch of word.normalize('NFC')) {
    const c = ch.codePointAt(0);
    if (/\p{M}/u.test(ch)) continue; // combining marks take no width
    if ((c >= 0x3000 && c <= 0x9fff) || (c >= 0xac00 && c <= 0xd7af)) w += 1.02;
    else if (c >= 0x0e00 && c <= 0x0e7f) w += 0.62;
    else if (ch === ' ') w += 0.3;
    else if (/[mwMW]/.test(ch)) w += 0.88;
    else if (/[A-Z]/.test(ch)) w += 0.7;
    else w += 0.6;
  }
  return w * fs * 1.08 + fs * 0.3;
}

function wordCloudScene(concept, targetLang, seed) {
  const R = rng(seed);
  const all = WORDS[concept];
  const target = all.find((x) => x[0] === targetLang);
  const others = shuffled(R, all.filter((x) => x !== target)).slice(0, 22);
  const W = 900, H = 1040, cx = W / 2, cy = H / 2, ex = 430, ey = 500;
  const boxes = [], out = [];
  let targetBox = null;
  for (const item of [target, ...others]) {
    const fs = item === target ? 40 + R() * 8 : 32 + R() * 22;
    const rot = pick(R, [0, 0, 0, 0, 90, -90, 180]);
    const tw = wordWidth(item[1], fs), th = fs * 1.2;
    const [bw, bh] = rot === 90 || rot === -90 ? [th, tw] : [tw, th];
    let placed = null;
    for (let tries = 0; tries < 400 && !placed; tries++) {
      // aim inside an ellipse so the cloud looks like a blob
      const a = R() * Math.PI * 2, d = Math.sqrt(R());
      const x = cx + Math.cos(a) * ex * d, y = cy + Math.sin(a) * ey * d;
      const b = { x0: x - bw / 2, y0: y - bh / 2, x1: x + bw / 2, y1: y + bh / 2 };
      if (b.x0 < 8 || b.y0 < 8 || b.x1 > W - 8 || b.y1 > H - 8) continue;
      if (boxes.some((o) => b.x0 < o.x1 + 6 && b.x1 > o.x0 - 6 && b.y0 < o.y1 + 6 && b.y1 > o.y0 - 6)) continue;
      placed = { x, y, b };
    }
    if (!placed) continue;
    boxes.push(placed.b);
    out.push(`<text x="${r1(placed.x)}" y="${r1(placed.y)}" font-size="${r1(fs)}" transform="rotate(${rot} ${r1(placed.x)} ${r1(placed.y)})">${escXml(item[1])}</text>`);
    if (item === target) targetBox = placed.b;
  }
  const b = targetBox;
  return {
    scene: { w: W, h: H, svg: `<g text-anchor="middle" dominant-baseline="central" font-weight="900" fill="#fff" stroke="${INK}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${out.join('')}</g>` },
    targets: [{ type: 'poly', rings: [[[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]] }],
    word: target[1], said: target[2] || '',
  };
}

/* ------------------------------------------------------------- hats ---- */
// Each item is drawn in a 100 x 100 box. `c` is a random colour for items that come in any colour.
const s = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
const HATS = {
  'top hat': (c) => `<rect x="31" y="16" width="38" height="56" rx="3" fill="${INK}" ${s}/><rect x="31" y="56" width="38" height="8" fill="${c}"/><ellipse cx="50" cy="73" rx="34" ry="7" fill="${INK}" ${s}/>`,
  'baseball cap': (c) => `<path d="M22 66a28 28 0 0 1 56 0z" fill="${c}" ${s}/><path d="M74 66q16 0 22 8q-12 3-24 0z" fill="${c}" ${s}/><path d="M50 38v28" ${s} fill="none"/><circle cx="50" cy="37" r="3" fill="${INK}"/>`,
  'cowboy hat': (c) => `<path d="M34 62q-2-26 8-34q8 6 16 0q10 8 8 34z" fill="${c}" ${s}/><path d="M8 58q6 14 42 14t42-14q-6 10-42 10T8 58z" fill="${c}" ${s}/>`,
  beanie: (c) => `<path d="M24 66a26 30 0 0 1 52 0z" fill="${c}" ${s}/><rect x="22" y="62" width="56" height="14" rx="4" fill="${c}" ${s}/><path d="M30 63v12M38 63v12M46 63v12M54 63v12M62 63v12M70 63v12" stroke="${INK}" stroke-width="2"/><circle cx="50" cy="31" r="8" fill="#fff" ${s}/>`,
  beret: (c) => `<ellipse cx="48" cy="58" rx="36" ry="14" transform="rotate(-8 48 58)" fill="${c}" ${s}/><path d="M24 66q24 8 46 0" fill="none" ${s}/><path d="M50 44v-7" ${s}/>`,
  "chef's hat": () => `<rect x="32" y="56" width="36" height="20" rx="3" fill="#fff" ${s}/><path d="M33 58q-16-4-12-20q4-12 16-8q2-14 13-14t13 14q12-4 16 8q4 16-12 20z" fill="#fff" ${s}/>`,
  'party hat': (c) => `<path d="M30 76L50 18l20 58z" fill="${c}" ${s}/><path d="M40 47l20 6M35 62l30 8" stroke="#fff" stroke-width="4"/><circle cx="50" cy="16" r="6" fill="#ffd23f" ${s}/>`,
  crown: () => `<path d="M24 74V38l13 13 13-20 13 20 13-13v36z" fill="#ffd23f" ${s}/><circle cx="37" cy="64" r="3.5" fill="#ff5252"/><circle cx="50" cy="64" r="3.5" fill="#4cc9f0"/><circle cx="63" cy="64" r="3.5" fill="#5ad17a"/>`,
  'graduation cap': () => `<path d="M30 52v16q20 10 40 0V52" fill="${INK}" ${s}/><path d="M8 44l42-16 42 16-42 16z" fill="${INK}" ${s}/><path d="M50 44l26 8v16" stroke="#ffd23f" stroke-width="3" fill="none"/><path d="M73 68h6l-1 8h-4z" fill="#ffd23f"/>`,
  'witch hat': () => `<path d="M30 70L44 30q4-14 18-20q-8 10-6 22L70 70z" fill="#3d3346" ${s}/><ellipse cx="50" cy="72" rx="40" ry="8" fill="#3d3346" ${s}/><rect x="33" y="60" width="34" height="7" fill="#a78bfa"/>`,
  'hard hat': () => `<path d="M24 66a26 26 0 0 1 52 0z" fill="#ffd23f" ${s}/><rect x="16" y="64" width="68" height="9" rx="4" fill="#ffd23f" ${s}/><path d="M50 40v24M40 43l3 21M60 43l-3 21" stroke="${INK}" stroke-width="2.5" fill="none"/>`,
  'bowler hat': () => `<path d="M30 66q0-34 20-34t20 34z" fill="${INK}" ${s}/><path d="M20 66q30 10 60 0q-2 6-30 7t-30-7z" fill="${INK}" ${s}/><rect x="30" y="58" width="40" height="5" fill="#b0b7c3"/>`,
  fez: () => `<path d="M33 74l5-48h24l5 48z" fill="#d23a3a" ${s}/><path d="M50 26l14 10v16" stroke="${INK}" stroke-width="2.5" fill="none"/><path d="M61 52l6 0-1 9h-4z" fill="${INK}"/>`,
  'Santa hat': () => `<path d="M24 66q6-44 34-46q20 0 26 24l-8 4q-4-12-14-12q-10 10-10 30z" fill="#e03a3a" ${s}/><rect x="20" y="62" width="44" height="13" rx="6" fill="#fff" ${s}/><circle cx="80" cy="50" r="8" fill="#fff" ${s}/>`,
};

/* ------------------------------------------------------------ shoes ---- */
const SHOES = {
  trainer: (c) => `<path d="M10 64q2-22 18-24l14 6q14 4 30 6q20 2 20 14z" fill="${c}" ${s}/><rect x="8" y="62" width="86" height="12" rx="6" fill="#fff" ${s}/><path d="M38 46l6 6M46 47l5 6M54 48l4 6" stroke="${INK}" stroke-width="2.5"/><path d="M24 58q20-2 38-10" stroke="#fff" stroke-width="4" fill="none"/>`,
  'high heel': (c) => `<path d="M12 46q4-6 12 0q14 12 30 18q16 6 36 6l2 6H62q-24-2-40-22z" fill="${c}" ${s}/><path d="M12 46l2 40h6l2-34" fill="${c}" ${s}/>`,
  'cowboy boot': () => `<path d="M26 12h30l2 44q18 2 32 14l4 6H42l-6 8h-12z" fill="#b5713b" ${s}/><path d="M30 24q12 6 24 0M32 36q10 6 20 0" stroke="#ffd23f" stroke-width="2.5" fill="none"/><rect x="24" y="12" width="34" height="6" fill="#8b5429"/>`,
  'wellington boot': (c) => `<path d="M28 10h30v52q20 0 30 10v12H24z" fill="${c}" ${s}/><rect x="22" y="80" width="68" height="8" rx="3" fill="${INK}"/><path d="M28 18h30" stroke="${INK}" stroke-width="2.5"/>`,
  'flip-flop': (c) => `<path d="M50 8q22 0 22 30q0 18-6 34q-6 18-16 18t-16-18q-6-16-6-34q0-30 22-30z" fill="${c}" ${s}/><path d="M50 30q-12 4-16 18M50 30q12 4 16 18" fill="none" stroke="${INK}" stroke-width="5"/><circle cx="50" cy="30" r="3" fill="${INK}"/>`,
  'ice skate': (c) => `<path d="M24 14h26v36q20 4 32 10q6 4 6 12H22z" fill="${c}" ${s}/><path d="M14 84h78q4 0 4-4" fill="none" ${s}/><path d="M30 72v12M76 72v12" ${s}/><path d="M28 24l18 0M28 34l18 0" stroke="${INK}" stroke-width="2"/>`,
  'roller skate': (c) => `<path d="M24 12h26v36q20 4 32 10q6 4 6 12H22z" fill="${c}" ${s}/><rect x="18" y="68" width="72" height="8" rx="3" fill="${INK}"/><circle cx="28" cy="84" r="7" fill="#ffd23f" ${s}/><circle cx="46" cy="84" r="7" fill="#ffd23f" ${s}/><circle cx="64" cy="84" r="7" fill="#ffd23f" ${s}/><circle cx="82" cy="84" r="7" fill="#ffd23f" ${s}/>`,
  'football boot': (c) => `<path d="M12 60q2-22 18-24l14 6q14 4 28 6q20 2 20 14v8H12z" fill="${c}" ${s}/><path d="M18 70v8M30 70v8M60 70v8M74 70v8M86 70v8" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M40 44l6 8M48 45l5 8" stroke="#fff" stroke-width="2.5"/>`,
  'ballet shoe': () => `<path d="M12 60q4-14 20-14q20 0 40 4q18 4 18 12t-16 8H24q-12 0-12-10z" fill="#f9a8d4" ${s}/><path d="M34 48q4 -30 20 -40M46 49q-10-26 2-40" fill="none" stroke="#f9a8d4" stroke-width="4"/><path d="M34 48q4 -30 20 -40M46 49q-10-26 2-40" fill="none" stroke="${INK}" stroke-width="1"/>`,
};

const ITEM_COLORS = ['#ff8a5c', '#4cc9f0', '#5ad17a', '#a78bfa', '#ffd23f', '#ff6fb5', '#2ec4b6', '#ff5252'];

function lineupScene(set, targetKind, seed) {
  const R = rng(seed);
  const kinds = Object.keys(set).filter((k) => k !== targetKind);
  const cols = 4, rows = 4, W = 900, H = 1000, cw = W / cols, ch = H / rows;
  const answer = Math.floor(R() * cols * rows);
  const out = [];
  let target;
  for (let i = 0; i < cols * rows; i++) {
    const kind = i === answer ? targetKind : pick(R, kinds);
    const k = 1.7 + R() * 0.25, rot = (R() - 0.5) * 24;
    const cx = cw * (i % cols) + cw / 2 + (R() - 0.5) * 30, cy = ch * Math.floor(i / cols) + ch / 2 + (R() - 0.5) * 30;
    out.push(`<g transform="translate(${r1(cx)} ${r1(cy)}) rotate(${r1(rot)}) scale(${r1(k * 100) / 100}) translate(-50 -50)">${set[kind](pick(R, ITEM_COLORS))}</g>`);
    if (i === answer) target = { type: 'circle', cx, cy, r: 46 * k };
  }
  return { scene: { w: W, h: H, svg: out.join('') }, targets: [target] };
}

/* ------------------------------------------------------------- race ---- */
// A closed, non-crossing track. Cars race in the direction of the arrows and are all on their
// first lap, so the car furthest along the track is in 1st place.
const CAR_COLORS = ['#ff5252', '#4cc9f0', '#ffd23f', '#5ad17a', '#a78bfa', '#ff8a5c', '#ff6fb5', '#2ec4b6'];
function raceScene(rank, seed) {
  const R = rng(seed);
  const W = 900, H = 1040, cx = W / 2, cy = H / 2, rx = 330, ry = 420;
  const a2 = 0.08 + R() * 0.07, a3 = 0.05 + R() * 0.06, p2 = R() * 6.28, p3 = R() * 6.28;
  const N = 720, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const k = 1 + a2 * Math.cos(2 * t + p2) + a3 * Math.cos(3 * t + p3);
    pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
  }
  const len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len[N];
  const at = (sAlong) => {
    let i = 1;
    while (i < N && len[i] < sAlong) i++;
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const f = (sAlong - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, ang: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI };
  };
  const d = 'M' + pts.map((p) => r1(p[0]) + ',' + r1(p[1])).join('L') + 'Z';
  const out = [
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="104" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="#fff" stroke-width="92" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".25" stroke-width="3" stroke-dasharray="18 16"/>`,
  ];
  // start / finish line (chequered), at the start of the track
  const st = at(0);
  let chk = '';
  for (let row = 0; row < 2; row++) for (let col = 0; col < 8; col++) {
    if ((row + col) % 2) chk += `<rect x="${row * 11 - 11}" y="${col * 11.5 - 46}" width="11" height="11.5" fill="${INK}"/>`;
  }
  out.push(`<g transform="translate(${r1(st.x)} ${r1(st.y)}) rotate(${r1(st.ang)})"><rect x="-11" y="-46" width="22" height="92" fill="#fff"/>${chk}</g>`);
  // direction arrows around the track
  for (const f of [0.04, 0.29, 0.54, 0.79]) {
    const p = at(f * L);
    out.push(`<g transform="translate(${r1(p.x)} ${r1(p.y)}) rotate(${r1(p.ang)})"><path d="M-14 -16L10 0L-14 16" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g>`);
  }
  // cars: spread out, never next to the start/finish line or the arrows, all at different distances
  const n = 7, minGap = L * 0.06, avoid = [0.04, 0.29, 0.54, 0.79].map((f) => f * L);
  let positions;
  for (let tries = 0; tries < 500; tries++) {
    positions = Array.from({ length: n }, () => L * (0.08 + R() * 0.84)).sort((a, b) => a - b);
    const okGap = positions.every((p, i) => i === 0 || p - positions[i - 1] >= minGap);
    const okArrows = positions.every((p) => avoid.every((a) => Math.abs(p - a) > 40));
    if (okGap && okArrows) break;
  }
  const colors = shuffled(R, CAR_COLORS);
  const cars = positions.map((p, i) => ({ s: p, color: colors[i] }));
  cars.forEach((c) => {
    const p = at(c.s);
    c.x = p.x; c.y = p.y;
    out.push(`<g transform="translate(${r1(p.x)} ${r1(p.y)}) rotate(${r1(p.ang)})"><rect x="-27" y="-15" width="54" height="30" rx="10" fill="${c.color}" stroke="${INK}" stroke-width="3.5"/><rect x="4" y="-11" width="12" height="22" rx="4" fill="#fff" stroke="${INK}" stroke-width="2.5"/><rect x="-22" y="-10" width="8" height="20" rx="3" fill="${INK}" fill-opacity=".35"/></g>`);
  });
  const byPlace = cars.slice().sort((a, b) => b.s - a.s); // 1st = furthest along
  const t = byPlace[rank - 1];
  return { scene: { w: W, h: H, svg: out.join('') }, targets: [{ type: 'circle', cx: t.x, cy: t.y, r: 32 }] };
}

module.exports = { WORDS, wordCloudScene, HATS, SHOES, lineupScene, raceScene };
