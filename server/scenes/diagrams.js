'use strict';
// Hand-built diagram scenes. Each builder returns { w, h, svg } plus whatever it
// needs to describe answer targets in the same coordinates.
const INK = '#2b2233';
const r1 = (n) => Math.round(n * 10) / 10;
const pts = (arr) => arr.map((p) => r1(p[0]) + ',' + r1(p[1])).join(' ');

/* ---------------------------------------------------------------- body ---- */
// Front view, the person faces the viewer: the person's LEFT is on the viewer's RIGHT.
function limb(x1, y1, a, x2, y2, b) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  return `<polygon points="${pts([[x1 + nx * a, y1 + ny * a], [x2 + nx * b, y2 + ny * b], [x2 - nx * b, y2 - ny * b], [x1 - nx * a, y1 - ny * a]])}"/>` +
    `<circle cx="${x1}" cy="${y1}" r="${a}"/><circle cx="${x2}" cy="${y2}" r="${b}"/>`;
}
const mirror = (x) => 400 - x;

function bodyScene() {
  const parts = [];
  parts.push('<ellipse cx="200" cy="78" rx="38" ry="48"/>');
  parts.push(limb(200, 112, 19, 200, 166, 21));
  parts.push('<path d="M132 170Q200 156 268 170L278 205Q266 240 262 280Q254 330 254 360Q266 400 268 438L132 438Q134 400 146 360Q146 330 138 280Q134 240 122 205Z"/>');
  parts.push('<path d="M134 428L266 428L264 470Q234 500 200 494Q166 500 136 470Z"/>');
  for (const s of [1, -1]) {
    const X = (x) => (s === 1 ? x : mirror(x));
    parts.push(`<circle cx="${X(134)}" cy="188" r="25"/>`);
    parts.push(limb(X(127), 198, 20, X(98), 318, 15));
    parts.push(limb(X(98), 318, 15, X(80), 436, 11));
    parts.push(`<ellipse cx="${X(75)}" cy="468" rx="15" ry="30" transform="rotate(${s * 10} ${X(75)} 468)"/>`);
    parts.push(limb(X(166), 452, 34, X(170), 612, 20));
    parts.push(limb(X(170), 612, 20, X(172), 768, 12));
    parts.push(`<ellipse cx="${X(166)}" cy="790" rx="22" ry="13"/>`);
  }
  const shapes = parts.join('');
  const details = [
    'M178 177Q160 170 141 179', 'M222 177Q240 170 259 179', // collarbones
    'M150 238Q175 260 197 247', 'M250 238Q225 260 203 247', // chest
    'M158 604Q170 615 182 604', 'M242 604Q230 615 218 604', // knees
    'M152 446Q172 470 194 488', 'M248 446Q228 470 206 488', // groin
    'M97 312Q101 319 98 326', 'M303 312Q299 319 302 326', // elbows
  ].map((d) => `<path d="${d}"/>`).join('') + '<circle cx="200" cy="362" r="3.2"/>';
  const svg =
    `<g fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round">${shapes}</g>` +
    `<g fill="#fff">${shapes}</g>` +
    `<g fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="2" stroke-linecap="round">${details}</g>`;
  return { w: 400, h: 820, svg };
}

// Answer regions on the body above (approximate organ positions, front projection).
const BODY_TARGETS = {
  brain: [{ type: 'ellipse', cx: 200, cy: 66, rx: 32, ry: 28 }],
  thyroid: [{ type: 'ellipse', cx: 200, cy: 150, rx: 14, ry: 7 }],
  heart: [{ type: 'ellipse', cx: 211, cy: 252, rx: 21, ry: 24 }],
  liver: [{ type: 'ellipse', cx: 180, cy: 300, rx: 38, ry: 20 }],
  stomach: [{ type: 'ellipse', cx: 224, cy: 304, rx: 21, ry: 19 }],
  spleen: [{ type: 'ellipse', cx: 249, cy: 296, rx: 9, ry: 15 }],
  gallbladder: [{ type: 'circle', cx: 186, cy: 318, r: 8 }],
  pancreas: [{ type: 'ellipse', cx: 212, cy: 324, rx: 27, ry: 7 }],
  kidneys: [{ type: 'ellipse', cx: 174, cy: 338, rx: 10, ry: 18 }, { type: 'ellipse', cx: 226, cy: 338, rx: 10, ry: 18 }],
  appendix: [{ type: 'circle', cx: 170, cy: 398, r: 10 }],
  bladder: [{ type: 'ellipse', cx: 200, cy: 430, rx: 18, ry: 12 }],
  leftKneecap: [{ type: 'circle', cx: 230, cy: 608, r: 14 }],
  rightElbow: [{ type: 'circle', cx: 98, cy: 318, r: 14 }],
  leftWrist: [{ type: 'circle', cx: 320, cy: 437, r: 11 }],
  rightCollarbone: [{ type: 'poly', rings: [[[141, 172], [178, 170], [180, 184], [141, 186]]] }],
};

/* --------------------------------------------------------------- teeth ---- */
// Upper dental arch seen from below, incisors at the top. Tooth sizes are typical
// adult crown dimensions (mesio-distal x bucco-lingual, mm).
const TOOTH_TYPES = [
  { key: 'central', md: 8.5, bl: 7 },
  { key: 'lateral', md: 6.5, bl: 6 },
  { key: 'canine', md: 7.5, bl: 8 },
  { key: 'pm1', md: 7, bl: 9 },
  { key: 'pm2', md: 6.5, bl: 9 },
  { key: 'm1', md: 10, bl: 11 },
  { key: 'm2', md: 9, bl: 11 },
  { key: 'm3', md: 8.5, bl: 10 },
];

function teethScene() {
  const W = 600, H = 700;
  const P = [[300, 112], [178, 110], [108, 270], [126, 640]];
  const bez = (t) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]);
  };
  const N = 800, samples = [bez(0)], lens = [0];
  for (let i = 1; i <= N; i++) {
    const p = bez(i / N);
    lens.push(lens[i - 1] + Math.hypot(p[0] - samples[i - 1][0], p[1] - samples[i - 1][1]));
    samples.push(p);
  }
  const L = lens[N];
  const at = (s) => {
    let i = 1;
    while (i < N && lens[i] < s) i++;
    const p = samples[i], q = samples[i - 1];
    const len = Math.hypot(p[0] - q[0], p[1] - q[1]);
    return { x: p[0], y: p[1], tx: (p[0] - q[0]) / len, ty: (p[1] - q[1]) / len };
  };
  const gap = 0.6;
  const totalMm = TOOTH_TYPES.reduce((a, t) => a + t.md + gap, 0);
  const k = L / totalMm;
  const teeth = [];
  let s = gap * k * 0.5;
  for (const t of TOOTH_TYPES) {
    const c = at(s + (t.md * k) / 2);
    s += (t.md + gap) * k;
    for (const side of [1, -1]) {
      const cx = side === 1 ? c.x : W - c.x;
      const tx = side * c.tx, ty = c.ty;
      teeth.push({ key: t.key, cx, cy: c.y, tx, ty, a: (t.md * k) / 2, b: (t.bl * k) / 2 });
    }
  }
  const out = [];
  // palate
  out.push(`<path d="M300 190L300 440" stroke="${INK}" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" fill="none"/>`);
  for (const [y, dx] of [[215, 70], [250, 95], [285, 105]]) {
    out.push(`<path d="M${300 - dx} ${y + 18}Q${300 - dx / 2} ${y - 8} 296 ${y}M${300 + dx} ${y + 18}Q${300 + dx / 2} ${y - 8} 304 ${y}" stroke="${INK}" stroke-opacity=".35" stroke-width="2.5" fill="none" stroke-linecap="round"/>`);
  }
  const regions = {};
  for (const th of teeth) {
    const ang = (Math.atan2(th.ty, th.tx) * 180) / Math.PI;
    const isMolar = th.key[0] === 'm', isPm = th.key.startsWith('pm');
    const rx = th.key === 'canine' ? Math.min(th.a, th.b) * 0.9 : Math.min(th.a, th.b) * (isMolar ? 0.45 : 0.6);
    let detail = '';
    if (isMolar) detail = `<path d="M${-th.a * 0.55} 0L${th.a * 0.55} 0M0 ${-th.b * 0.55}L0 ${th.b * 0.55}" />`;
    else if (isPm) detail = `<path d="M${-th.a * 0.5} 0L${th.a * 0.5} 0"/>`;
    else if (th.key === 'canine') detail = `<circle r="2.4"/>`;
    else detail = `<path d="M${-th.a * 0.6} ${-th.b * 0.25}L${th.a * 0.6} ${-th.b * 0.25}"/>`;
    out.push(`<g transform="translate(${r1(th.cx)} ${r1(th.cy)}) rotate(${r1(ang)})">` +
      `<rect x="${r1(-th.a)}" y="${r1(-th.b)}" width="${r1(2 * th.a)}" height="${r1(2 * th.b)}" rx="${r1(rx)}" fill="#fff" stroke="${INK}" stroke-width="4"/>` +
      `<g fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round">${detail}</g></g>`);
    const corners = [[-th.a, -th.b], [th.a, -th.b], [th.a, th.b], [-th.a, th.b]].map(([u, v]) => [
      th.cx + u * th.tx - v * th.ty,
      th.cy + u * th.ty + v * th.tx,
    ]);
    (regions[th.key] = regions[th.key] || []).push({ type: 'poly', rings: [corners] });
  }
  return { w: W, h: H, svg: out.join(''), regions };
}

/* ------------------------------------------------------- periodic table ---- */
function elementCell(z) {
  if (z === 1) return { row: 0, col: 0 };
  if (z === 2) return { row: 0, col: 17 };
  const block = (start, row) => {
    const i = z - start;
    if (i < 2) return { row, col: i };
    return { row, col: i + 10 };
  };
  if (z <= 10) return block(3, 1);
  if (z <= 18) return block(11, 2);
  if (z <= 36) return { row: 3, col: z - 19 };
  if (z <= 54) return { row: 4, col: z - 37 };
  if (z <= 56) return { row: 5, col: z - 55 };
  if (z <= 71) return { row: 7.4, col: 2 + (z - 57) };
  if (z <= 86) return { row: 5, col: z - 69 };
  if (z <= 88) return { row: 6, col: z - 87 };
  if (z <= 103) return { row: 8.4, col: 2 + (z - 89) };
  return { row: 6, col: z - 101 };
}

const PT = { w: 1000, h: 600, size: 52, step: 55, x0: 10, y0: 12 };
function cellRect(z) {
  const { row, col } = elementCell(z);
  return { x: PT.x0 + col * PT.step, y: PT.y0 + row * PT.step, s: PT.size };
}
function periodicScene() {
  const out = [];
  for (let z = 1; z <= 118; z++) {
    const c = cellRect(z);
    out.push(`<rect x="${r1(c.x)}" y="${r1(c.y)}" width="${c.s}" height="${c.s}" rx="5"/>`);
  }
  const ph = [5, 6].map((row) => `<rect x="${PT.x0 + 2 * PT.step}" y="${PT.y0 + row * PT.step}" width="${PT.size}" height="${PT.size}" rx="5" stroke-dasharray="5 5"/>`).join('');
  const svg = `<g fill="#fff" stroke="${INK}" stroke-width="2.5">${out.join('')}</g><g fill="none" stroke="#fff" stroke-width="2.5">${ph}</g>`;
  return { w: PT.w, h: PT.h, svg };
}
function elementTarget(z) {
  const c = cellRect(z);
  return [{ type: 'poly', rings: [[[c.x, c.y], [c.x + c.s, c.y], [c.x + c.s, c.y + c.s], [c.x, c.y + c.s]]] }];
}

/* -------------------------------------------------------- solar system ---- */
const PLANETS = [
  ['Mercury', 7], ['Venus', 13], ['Earth', 14], ['Mars', 9],
  ['Jupiter', 52], ['Saturn', 44], ['Uranus', 26], ['Neptune', 25],
];
function solarScene() {
  const W = 1000, H = 340, cy = 170;
  const sum = PLANETS.reduce((a, p) => a + 2 * p[1], 0);
  const gap = (W - 95 - 30 - sum) / (PLANETS.length - 1);
  let x = 95;
  const out = [`<circle cx="-150" cy="${cy}" r="215" fill="#fff" stroke="${INK}" stroke-width="4"/>`];
  const regions = {};
  for (const [name, r] of PLANETS) {
    x += r;
    if (name === 'Saturn') {
      const R2 = r * 2, r2 = r1(r * 0.42);
      out.push(`<g transform="translate(${r1(x)} ${cy}) rotate(-14)" fill="none" stroke="${INK}" stroke-width="4">` +
        `<ellipse rx="${R2}" ry="${r2}"/><circle r="${r}" fill="#fff"/>` +
        `<path d="M${-R2} 0A${R2} ${r2} 0 0 0 ${R2} 0"/></g>`);
    } else {
      out.push(`<circle cx="${r1(x)}" cy="${cy}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="4"/>`);
    }
    regions[name] = [{ type: 'circle', cx: x, cy, r: Math.max(r, 16) }];
    x += r + gap;
  }
  return { w: W, h: H, svg: out.join(''), regions };
}

/* -------------------------------------------------------- number lines ---- */
const NL = { w: 1000, h: 300, x0: 70, x1: 930, y: 170 };
function fmt(v) {
  if (Number.isInteger(v)) return v < 0 ? '\u2212' + Math.abs(v) : String(v);
  return String(v);
}
function lineScene({ min, max, step, unit = '' }) {
  const out = [`<line x1="${NL.x0}" y1="${NL.y}" x2="${NL.x1}" y2="${NL.y}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`];
  const X = (v) => NL.x0 + ((v - min) / (max - min)) * (NL.x1 - NL.x0);
  const n = Math.round((max - min) / step);
  for (let i = 0; i <= n; i++) {
    const end = i === 0 || i === n;
    const h = end ? 26 : 14;
    out.push(`<line x1="${r1(X(min + i * step))}" y1="${NL.y - h}" x2="${r1(X(min + i * step))}" y2="${NL.y + h}" stroke="${INK}" stroke-width="${end ? 5 : 3}" stroke-linecap="round"/>`);
  }
  const label = (v) => `<text x="${r1(X(v))}" y="${NL.y + 72}" text-anchor="middle" font-size="40" font-weight="800" fill="#fff" stroke="${INK}" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${fmt(v)}${unit}</text>`;
  out.push(label(min), label(max));
  return { w: NL.w, h: NL.h, svg: out.join(''), X };
}
function lineTarget(X, value) {
  const x = X(value), tol = (NL.x1 - NL.x0) * 0.006;
  return [{ type: 'xband', x0: x - tol, x1: x + tol, y0: NL.y - 40, y1: NL.y + 40 }];
}

/* -------------------------------------------------------------- piano ---- */
const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const BLACK_AFTER = { C: 'C#', D: 'D#', F: 'F#', G: 'G#', A: 'A#' };
function pianoScene() {
  const W = 1000, H = 420, top = 20, kh = 380, n = 14, kw = W / n, bw = kw * 0.6, bh = kh * 0.62;
  const out = [], regions = {};
  const add = (note, shape) => (regions[note] = regions[note] || []).push(shape);
  const blacks = [];
  for (let i = 0; i < n; i++) {
    const note = WHITE[i % 7];
    const x = i * kw;
    out.push(`<rect x="${r1(x)}" y="${top}" width="${r1(kw)}" height="${kh}" rx="6" fill="#fff" stroke="${INK}" stroke-width="4"/>`);
    const leftCut = i % 7 !== 0 && BLACK_AFTER[WHITE[(i - 1) % 7]] ? bw / 2 : 0;
    const rightCut = i < n - 1 && BLACK_AFTER[note] ? bw / 2 : 0;
    add(note, { type: 'poly', rings: [[
      [x + leftCut, top], [x + kw - rightCut, top], [x + kw - rightCut, top + bh], [x + kw, top + bh],
      [x + kw, top + kh], [x, top + kh], [x, top + bh], [x + leftCut, top + bh],
    ]] });
    if (i < n - 1 && BLACK_AFTER[note]) blacks.push({ note: BLACK_AFTER[note], x: x + kw - bw / 2 });
  }
  for (const b of blacks) {
    out.push(`<rect x="${r1(b.x)}" y="${top}" width="${r1(bw)}" height="${r1(bh)}" rx="5" fill="${INK}" stroke="${INK}" stroke-width="4"/>`);
    add(b.note, { type: 'poly', rings: [[[b.x, top], [b.x + bw, top], [b.x + bw, top + bh], [b.x, top + bh]]] });
  }
  return { w: W, h: H + 10, svg: out.join(''), regions };
}

/* -------------------------------------------------------------- chess ---- */
const CH = { b: 24, s: 94 };
function chessScene() {
  const W = CH.b * 2 + CH.s * 8;
  const out = [`<rect x="4" y="4" width="${W - 8}" height="${W - 8}" rx="14" fill="#fff" stroke="${INK}" stroke-width="5"/>`];
  for (let f = 0; f < 8; f++) {
    for (let r = 0; r < 8; r++) {
      const light = (f + r) % 2 === 1;
      if (light) continue;
      const x = CH.b + f * CH.s, y = CH.b + (7 - r) * CH.s;
      out.push(`<rect x="${x}" y="${y}" width="${CH.s}" height="${CH.s}" fill="#9c6b8a"/>`);
    }
  }
  out.push(`<rect x="${CH.b}" y="${CH.b}" width="${CH.s * 8}" height="${CH.s * 8}" fill="none" stroke="${INK}" stroke-width="4"/>`);
  return { w: W, h: W, svg: out.join('') };
}
function squareTarget(sq) {
  const f = sq.charCodeAt(0) - 97, r = Number(sq[1]) - 1;
  const x = CH.b + f * CH.s, y = CH.b + (7 - r) * CH.s;
  return { type: 'poly', rings: [[[x, y], [x + CH.s, y], [x + CH.s, y + CH.s], [x, y + CH.s]]] };
}

/* ------------------------------------------------- generated puzzles ---- */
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

function clockScene(seed) {
  const R = rng(seed);
  const times = new Set();
  while (times.size < 9) {
    const h = 1 + Math.floor(R() * 12), m = 5 * Math.floor(R() * 12);
    times.add(h + ':' + String(m).padStart(2, '0'));
  }
  const list = [...times];
  const answerIndex = Math.floor(R() * 9);
  const out = [], W = 900, rad = 118;
  let target = null;
  list.forEach((t, i) => {
    const [h, m] = t.split(':').map(Number);
    const cx = 150 + (i % 3) * 300, cy = 150 + Math.floor(i / 3) * 300;
    out.push(`<circle cx="${cx}" cy="${cy}" r="${rad}" fill="#fff" stroke="${INK}" stroke-width="6"/>`);
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, big = k % 3 === 0;
      const r0 = rad - (big ? 26 : 16), rr = rad - 8;
      out.push(`<line x1="${r1(cx + Math.sin(a) * r0)}" y1="${r1(cy - Math.cos(a) * r0)}" x2="${r1(cx + Math.sin(a) * rr)}" y2="${r1(cy - Math.cos(a) * rr)}" stroke="${INK}" stroke-width="${big ? 6 : 3}" stroke-linecap="round"/>`);
    }
    const ha = (((h % 12) + m / 60) * Math.PI) / 6, ma = (m * Math.PI) / 30;
    out.push(`<line x1="${cx}" y1="${cy}" x2="${r1(cx + Math.sin(ha) * rad * 0.5)}" y2="${r1(cy - Math.cos(ha) * rad * 0.5)}" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>`);
    out.push(`<line x1="${cx}" y1="${cy}" x2="${r1(cx + Math.sin(ma) * rad * 0.8)}" y2="${r1(cy - Math.cos(ma) * rad * 0.8)}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`);
    out.push(`<circle cx="${cx}" cy="${cy}" r="8" fill="${INK}"/>`);
    if (i === answerIndex) target = { type: 'circle', cx, cy, r: rad };
  });
  return { scene: { w: W, h: W, svg: out.join('') }, time: list[answerIndex], targets: [target] };
}

function regularPolygon(n, r, rot) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i * 2 * Math.PI) / n;
    p.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return p;
}
function triangleFromAngles(A, B, size) {
  // side c = 1 along x, angle A at origin, B at (1,0)
  const a = (A * Math.PI) / 180, b = (B * Math.PI) / 180;
  const t = Math.sin(b) / Math.sin(a + b);
  const p = [[0, 0], [1, 0], [Math.cos(a) * t, Math.sin(a) * t]];
  const cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
  const maxd = Math.max(...p.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  return p.map(([x, y]) => [((x - cx) / maxd) * size, ((y - cy) / maxd) * size]);
}
function rotate(poly, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return poly.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}

const SHAPE_PUZZLES = {
  rightTriangle: {
    label: 'The right-angled triangle',
    make(R, isTarget, size) {
      if (isTarget) {
        const A = 30 + R() * 30;
        return triangleFromAngles(A, 90, size); // angle at B is 90 degrees
      }
      for (;;) {
        const A = 48 + R() * 24, B = 48 + R() * 24, C = 180 - A - B;
        if (C >= 48 && C <= 72) return triangleFromAngles(A, B, size);
      }
    },
  },
  heptagon: {
    label: 'The 7-sided shape',
    make(R, isTarget, size) {
      const n = isTarget ? 7 : [5, 6, 8][Math.floor(R() * 3)];
      return regularPolygon(n, size, R() * Math.PI);
    },
  },
  square: {
    label: 'The perfect square',
    make(R, isTarget, size) {
      if (isTarget) return regularPolygon(4, size, Math.PI / 4);
      if (R() < 0.5) {
        const k = 1.3 + R() * 0.5, w = size * 0.95, h = w / k;
        return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [x * 0.75, y * 0.75]);
      }
      const ang = (55 + R() * 15) * (Math.PI / 180);
      const a = size * 0.8;
      return [[-a, 0], [0, -a * Math.tan(ang / 2)], [a, 0], [0, a * Math.tan(ang / 2)]];
    },
  },
  circle: {
    label: 'The perfect circle',
    make(R, isTarget, size) {
      const k = isTarget ? 1 : 1.15 + R() * 0.25;
      const p = [];
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI * 2) / 48;
        p.push([Math.cos(a) * size, (Math.sin(a) * size) / k]);
      }
      return p;
    },
  },
};

function shapesScene(kind, seed) {
  const R = rng(seed);
  const puzzle = SHAPE_PUZZLES[kind];
  const cols = 4, rows = 5, W = 900, H = 1000, cw = W / cols, chh = H / rows;
  const answer = Math.floor(R() * cols * rows);
  const out = [];
  let target;
  for (let i = 0; i < cols * rows; i++) {
    const size = Math.min(cw, chh) * (0.3 + R() * 0.1);
    let poly = puzzle.make(R, i === answer, size);
    poly = rotate(poly, R() * Math.PI * 2);
    const cx = cw * (i % cols) + cw / 2 + (R() - 0.5) * (cw / 2 - size) * 0.8;
    const cy = chh * Math.floor(i / cols) + chh / 2 + (R() - 0.5) * (chh / 2 - size) * 0.8;
    const placed = poly.map(([x, y]) => [cx + x, cy + y]);
    out.push(`<polygon points="${pts(placed)}"/>`);
    if (i === answer) target = { type: 'poly', rings: [placed] };
  }
  return {
    scene: { w: W, h: H, svg: `<g fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round">${out.join('')}</g>` },
    label: puzzle.label,
    targets: [target],
  };
}

module.exports = {
  bodyScene, BODY_TARGETS, teethScene, periodicScene, elementCell, elementTarget, solarScene,
  lineScene, lineTarget, pianoScene, chessScene, squareTarget, clockScene, shapesScene, SHAPE_PUZZLES,
};
