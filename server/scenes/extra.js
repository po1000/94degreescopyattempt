'use strict';
// More diagram scenes, each built from real-world measurements or standard layouts so the
// answers are exact. Every builder returns { w, h, svg, ... } plus the answer regions.
const INK = '#2b2233';
const r1 = (n) => Math.round(n * 10) / 10;
const rect = (x, y, w, h) => ({ type: 'poly', rings: [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]] });
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/* ------------------------------------------------------- guitar string ---- */
// One string of a guitar neck, nut on the left, frets 1..12 spaced by the equal-temperament
// rule (each fret is 2^(-1/12) of the remaining string length). Fret n is the gap just
// before fret wire n, where your finger goes.
function guitarScene() {
  const W = 1000, H = 260, x0 = 60, L = 1800, top = 75, bot = 185, mid = 130;
  const fx = (n) => x0 + L * (1 - Math.pow(2, -n / 12));
  const out = [`<rect x="${x0}" y="${top}" width="${r1(fx(12) + 30 - x0)}" height="${bot - top}" fill="#fff" stroke="${INK}" stroke-width="4"/>`];
  out.push(`<rect x="${x0 - 14}" y="${top - 4}" width="14" height="${bot - top + 8}" rx="3" fill="${INK}"/>`); // nut
  const regions = {};
  for (let n = 1; n <= 12; n++) {
    out.push(`<line x1="${r1(fx(n))}" y1="${top}" x2="${r1(fx(n))}" y2="${bot}" stroke="${INK}" stroke-width="5"/>`);
    const cx = (fx(n - 1) + fx(n)) / 2;
    if ([3, 5, 7, 9].includes(n)) out.push(`<circle cx="${r1(cx)}" cy="${mid + 30}" r="8" fill="${INK}" fill-opacity=".35"/>`);
    if (n === 12) out.push(`<circle cx="${r1(cx)}" cy="${mid + 30}" r="8" fill="${INK}" fill-opacity=".35"/><circle cx="${r1(cx)}" cy="${mid - 30}" r="8" fill="${INK}" fill-opacity=".35"/>`);
    regions[n] = [rect(fx(n - 1), top, fx(n) - fx(n - 1), bot - top)];
  }
  out.push(`<line x1="${x0 - 14}" y1="${mid}" x2="${r1(fx(12) + 30)}" y2="${mid}" stroke="${INK}" stroke-width="3"/>`);
  return { w: W, h: H, svg: out.join(''), regions };
}
// Which fret plays `note` on an open string tuned to `open` (1..12; 12 = same note an octave up).
function fretFor(open, note) {
  const d = (NOTES.indexOf(note) - NOTES.indexOf(open) + 12) % 12;
  return d === 0 ? 12 : d;
}

/* ---------------------------------------------------------- music staff ---- */
// Treble-clef staff. Lines from the bottom are E4 G4 B4 D5 F5; each note step is half a gap.
const STAFF = { w: 1000, h: 440, x0: 70, x1: 930, bottom: 300, gap: 40 };
const STEP_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
function staffY(name) { // e.g. 'C4', 'A5'
  const steps = STEP_NAMES.indexOf(name[0]) + 7 * Number(name.slice(1)) - (STEP_NAMES.indexOf('E') + 7 * 4);
  return STAFF.bottom - steps * (STAFF.gap / 2);
}
function staffScene() {
  const S = STAFF, out = [];
  for (let i = 0; i < 5; i++) {
    const y = S.bottom - i * S.gap;
    out.push(`<line x1="${S.x0}" y1="${y}" x2="${S.x1}" y2="${y}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`);
  }
  for (const y of [S.bottom + S.gap, S.bottom - 5 * S.gap]) { // faint ledger lines (C4 below, A5 above)
    out.push(`<line x1="${S.x0}" y1="${y}" x2="${S.x1}" y2="${y}" stroke="${INK}" stroke-opacity=".3" stroke-width="3" stroke-dasharray="14 12"/>`);
  }
  out.push(`<line x1="${S.x0}" y1="${S.bottom - 4 * S.gap}" x2="${S.x0}" y2="${S.bottom}" stroke="${INK}" stroke-width="4"/>`);
  out.push(`<line x1="${S.x1}" y1="${S.bottom - 4 * S.gap}" x2="${S.x1}" y2="${S.bottom}" stroke="${INK}" stroke-width="4"/>`);
  return { w: S.w, h: S.h, svg: out.join('') };
}
function staffTarget(name) {
  const y = staffY(name), tol = STAFF.gap * 0.22;
  return [{ type: 'yband', x0: STAFF.x0, x1: STAFF.x1, y0: y - tol, y1: y + tol }];
}

/* ------------------------------------------------------------ dartboard ---- */
// Standard board: numbers clockwise from the top. Radii in mm (BDO/WDF regulation board).
const DART_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const DR = { bull: 6.35, outerBull: 15.9, trebleIn: 99, trebleOut: 107, doubleIn: 162, doubleOut: 170, edge: 205 };
const DB = { c: 400, k: 1.9 }; // centre and px per mm
function arcPts(r, a0, a1, n = 16) { // angles in degrees, 0 = up, clockwise
  const p = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    p.push([DB.c + Math.sin(a) * r * DB.k, DB.c - Math.cos(a) * r * DB.k]);
  }
  return p;
}
const sector = (rIn, rOut, a0, a1) => [...arcPts(rOut, a0, a1), ...arcPts(rIn, a1, a0)];
const circlePts = (r) => arcPts(r, 0, 360, 72).slice(0, -1);
function dartScene() {
  const out = [`<circle cx="${DB.c}" cy="${DB.c}" r="${DR.edge * DB.k}" fill="${INK}"/>`];
  const poly = (pts, fill) => `<polygon points="${pts.map((p) => r1(p[0]) + ',' + r1(p[1])).join(' ')}" fill="${fill}" stroke="#fff" stroke-width="1.5"/>`;
  DART_ORDER.forEach((_, i) => {
    const a0 = i * 18 - 9, a1 = a0 + 18, dark = i % 2 === 0;
    const single = dark ? '#3d3346' : '#f5ecd9', ring = dark ? '#c94b5a' : '#5a9a6e';
    out.push(poly(sector(DR.trebleOut, DR.doubleIn, a0, a1), single), poly(sector(DR.outerBull, DR.trebleIn, a0, a1), single));
    out.push(poly(sector(DR.doubleIn, DR.doubleOut, a0, a1), ring), poly(sector(DR.trebleIn, DR.trebleOut, a0, a1), ring));
  });
  out.push(`<circle cx="${DB.c}" cy="${DB.c}" r="${DR.outerBull * DB.k}" fill="#5a9a6e" stroke="#fff" stroke-width="1.5"/>`);
  out.push(`<circle cx="${DB.c}" cy="${DB.c}" r="${DR.bull * DB.k}" fill="#c94b5a" stroke="#fff" stroke-width="1.5"/>`);
  return { w: 800, h: 800, svg: out.join('') };
}
function dartTarget(kind, number) {
  if (kind === 'bull') return [{ type: 'circle', cx: DB.c, cy: DB.c, r: DR.bull * DB.k }];
  if (kind === 'outerBull') return [{ type: 'poly', rings: [circlePts(DR.outerBull), circlePts(DR.bull)] }];
  const i = DART_ORDER.indexOf(number), a0 = i * 18 - 9, a1 = a0 + 18;
  if (kind === 'double') return [{ type: 'poly', rings: [sector(DR.doubleIn, DR.doubleOut, a0, a1)] }];
  if (kind === 'treble') return [{ type: 'poly', rings: [sector(DR.trebleIn, DR.trebleOut, a0, a1)] }];
  return [{ type: 'poly', rings: [sector(DR.outerBull, DR.doubleOut, a0, a1)] }]; // anywhere in that number
}

/* -------------------------------------------------------- football pitch ---- */
// 105 m x 68 m pitch with Laws-of-the-Game markings.
const FP = { k: 9, x: 27.5, y: 24, L: 105, W: 68 };
const fx = (m) => FP.x + m * FP.k, fy = (m) => FP.y + m * FP.k;
function footballScene() {
  const { L, W, k } = FP, out = [];
  const R = (x, y, w, h) => `<rect x="${r1(fx(x))}" y="${r1(fy(y))}" width="${r1(w * k)}" height="${r1(h * k)}"/>`;
  out.push(`<rect x="${r1(fx(-2))}" y="${r1(fy(W / 2 - 3.66))}" width="${2 * k}" height="${r1(7.32 * k)}"/>`); // goals
  out.push(`<rect x="${r1(fx(L))}" y="${r1(fy(W / 2 - 3.66))}" width="${2 * k}" height="${r1(7.32 * k)}"/>`);
  out.push(R(0, 0, L, W));
  out.push(`<line x1="${r1(fx(L / 2))}" y1="${fy(0)}" x2="${r1(fx(L / 2))}" y2="${r1(fy(W))}"/>`);
  out.push(`<circle cx="${r1(fx(L / 2))}" cy="${r1(fy(W / 2))}" r="${r1(9.15 * k)}"/>`);
  for (const side of [0, 1]) {
    const bx = side ? L - 16.5 : 0, gx = side ? L - 5.5 : 0;
    out.push(R(bx, W / 2 - 20.16, 16.5, 40.32), R(gx, W / 2 - 9.16, 5.5, 18.32));
    // penalty arc: the part of the 9.15 m circle round the spot that lies outside the box
    const sx = side ? L - 11 : 11, dir = side ? -1 : 1, dx = 16.5 - 11, dy = Math.sqrt(9.15 ** 2 - dx ** 2);
    out.push(`<path d="M${r1(fx(sx + dir * dx))} ${r1(fy(W / 2 - dy))}A${r1(9.15 * k)} ${r1(9.15 * k)} 0 0 ${side ? 0 : 1} ${r1(fx(sx + dir * dx))} ${r1(fy(W / 2 + dy))}"/>`);
  }
  for (const [cx, cy, a] of [[0, 0, 0], [L, 0, 90], [L, W, 180], [0, W, 270]]) {
    const t = (deg) => [fx(cx) + Math.cos((deg * Math.PI) / 180) * k, fy(cy) + Math.sin((deg * Math.PI) / 180) * k];
    const [p, q] = [t(a), t(a + 90)];
    out.push(`<path d="M${r1(p[0])} ${r1(p[1])}A${k} ${k} 0 0 1 ${r1(q[0])} ${r1(q[1])}"/>`);
  }
  const dots = [[11, W / 2], [L - 11, W / 2], [L / 2, W / 2]].map(([x, y]) => `<circle cx="${r1(fx(x))}" cy="${r1(fy(y))}" r="4" fill="${INK}"/>`).join('');
  return { w: 1000, h: 660, svg: `<g fill="#fff" stroke="${INK}" stroke-width="3">${out.join('')}</g>${dots}` };
}
function footballTarget(kind) {
  const { L, W, k } = FP, rr = (x, y, w, h) => rect(fx(x), fy(y), w * k, h * k);
  const spot = (x) => ({ type: 'circle', cx: fx(x), cy: fy(W / 2), r: 1 * k });
  if (kind === 'penaltySpot') return [spot(11), spot(L - 11)];
  if (kind === 'centreSpot') return [spot(L / 2)];
  if (kind === 'sixYardBox') return [rr(0, W / 2 - 9.16, 5.5, 18.32), rr(L - 5.5, W / 2 - 9.16, 5.5, 18.32)];
  if (kind === 'penaltyBox') return [rr(0, W / 2 - 20.16, 16.5, 40.32), rr(L - 16.5, W / 2 - 20.16, 16.5, 40.32)];
  if (kind === 'halfway') return [rr(L / 2 - 0.6, 0, 1.2, W)];
  if (kind === 'corner') return [[0, 0], [L, 0], [L, W], [0, W]].map(([x, y]) => ({ type: 'circle', cx: fx(x), cy: fy(y), r: 1.6 * k }));
  if (kind === 'arc') {
    // the "D": region between the penalty-box line and the arc
    const ring = (side) => {
      const sx = side ? L - 11 : 11, dir = side ? -1 : 1, edge = side ? L - 16.5 : 16.5, pts = [];
      const dy = Math.sqrt(9.15 ** 2 - 5.5 ** 2);
      for (let i = 0; i <= 20; i++) {
        const y = -dy + (2 * dy * i) / 20;
        pts.push([fx(sx + dir * Math.sqrt(9.15 ** 2 - y * y)), fy(W / 2 + y)]);
      }
      pts.push([fx(edge), fy(W / 2 + dy)], [fx(edge), fy(W / 2 - dy)]);
      return { type: 'poly', rings: [pts] };
    };
    return [ring(0), ring(1)];
  }
  throw new Error('football ' + kind);
}

/* --------------------------------------------------------- tennis court ---- */
// 23.77 m x 10.97 m (doubles), singles 8.23 m wide, service line 6.40 m from the net.
const TC = { k: 36, x: 72, y: 62, L: 23.77, W: 10.97, alley: 1.37, svc: 6.4 };
const tx = (m) => TC.x + m * TC.k, ty = (m) => TC.y + m * TC.k;
function tennisScene() {
  const { L, W, alley, svc, k } = TC, out = [];
  out.push(`<rect x="${tx(0)}" y="${ty(0)}" width="${r1(L * k)}" height="${r1(W * k)}"/>`);
  for (const y of [alley, W - alley]) out.push(`<line x1="${tx(0)}" y1="${r1(ty(y))}" x2="${r1(tx(L))}" y2="${r1(ty(y))}"/>`);
  for (const x of [L / 2 - svc, L / 2 + svc]) out.push(`<line x1="${r1(tx(x))}" y1="${r1(ty(alley))}" x2="${r1(tx(x))}" y2="${r1(ty(W - alley))}"/>`);
  out.push(`<line x1="${r1(tx(L / 2 - svc))}" y1="${r1(ty(W / 2))}" x2="${r1(tx(L / 2 + svc))}" y2="${r1(ty(W / 2))}"/>`);
  for (const x of [0, L]) out.push(`<line x1="${r1(tx(x))}" y1="${r1(ty(W / 2))}" x2="${r1(tx(x + (x ? -0.3 : 0.3)))}" y2="${r1(ty(W / 2))}"/>`);
  const net = `<line x1="${r1(tx(L / 2))}" y1="${r1(ty(-0.914))}" x2="${r1(tx(L / 2))}" y2="${r1(ty(W + 0.914))}" stroke="${INK}" stroke-width="7" stroke-dasharray="3 3"/>`;
  return { w: 1000, h: 520, svg: `<g fill="#fff" stroke="${INK}" stroke-width="3">${out.join('')}</g>${net}` };
}
function tennisTarget(kind) {
  const { L, W, alley, svc, k } = TC, rr = (x, y, w, h) => rect(tx(x), ty(y), w * k, h * k);
  const half = (W - 2 * alley) / 2;
  if (kind === 'serviceBox') return [[L / 2 - svc, alley], [L / 2 - svc, W / 2], [L / 2, alley], [L / 2, W / 2]].map(([x, y]) => rr(x, y, svc, half));
  if (kind === 'tramlines') return [rr(0, 0, L, alley), rr(0, W - alley, L, alley)];
  if (kind === 'net') return [rr(L / 2 - 0.25, -0.9, 0.5, W + 1.8)];
  if (kind === 'baseline') return [rr(-0.3, 0, 0.6, W), rr(L - 0.3, 0, 0.6, W)];
  if (kind === 'backcourt') return [rr(0, alley, L / 2 - svc, W - 2 * alley), rr(L / 2 + svc, alley, L / 2 - svc, W - 2 * alley)];
  throw new Error('tennis ' + kind);
}

/* ------------------------------------------------------------- keyboard ---- */
// US ANSI QWERTY main block, 15 key-units wide, no labels.
const KB_ROWS = [
  [['`', 1], ['1', 1], ['2', 1], ['3', 1], ['4', 1], ['5', 1], ['6', 1], ['7', 1], ['8', 1], ['9', 1], ['0', 1], ['-', 1], ['=', 1], ['Backspace', 2]],
  [['Tab', 1.5], ...'QWERTYUIOP[]'.split('').map((c) => [c, 1]), ['\\', 1.5]],
  [['Caps Lock', 1.75], ...'ASDFGHJKL;\''.split('').map((c) => [c, 1]), ['Enter', 2.25]],
  [['Shift', 2.25], ...'ZXCVBNM,./'.split('').map((c) => [c, 1]), ['Shift ', 2.75]],
  [['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['Space', 6.25], ['Alt ', 1.25], ['Win ', 1.25], ['Menu', 1.25], ['Ctrl ', 1.25]],
];
function keyboardScene() {
  const u = 64, pad = 20, gap = 5, out = [], keys = {};
  KB_ROWS.forEach((row, ri) => {
    let x = pad;
    for (const [name, wu] of row) {
      const k = { x: x + gap / 2, y: pad + ri * u + gap / 2, w: wu * u - gap, h: u - gap };
      out.push(`<rect x="${r1(k.x)}" y="${r1(k.y)}" width="${r1(k.w)}" height="${r1(k.h)}" rx="8"/>`);
      keys[name] = k;
      x += wu * u;
    }
  });
  const W = pad * 2 + 15 * u, H = pad * 2 + 5 * u;
  return { w: W, h: H, svg: `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="${INK}" fill-opacity=".12"/><g fill="#fff" stroke="${INK}" stroke-width="3">${out.join('')}</g>`, keys };
}
function keyTarget(scene, name) { const k = scene.keys[name]; return [rect(k.x, k.y, k.w, k.h)]; }

/* --------------------------------------------------------- phone keypad ---- */
// Standard telephone keypad (ITU E.161): 1 2 3 / 4 5 6 / 7 8 9 / * 0 #.
const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
function keypadScene() {
  const out = [], keys = {}, s = 150, gx = 40, gy = 30;
  KEYPAD.forEach((k, i) => {
    const cx = 120 + (i % 3) * (s + gx), cy = 110 + Math.floor(i / 3) * (s * 0.8 + gy);
    out.push(`<rect x="${cx - s / 2}" y="${r1(cy - s * 0.4)}" width="${s}" height="${s * 0.8}" rx="34"/>`);
    keys[k] = { cx, cy, w: s, h: s * 0.8 };
  });
  return { w: 620, h: 610, svg: `<g fill="#fff" stroke="${INK}" stroke-width="4">${out.join('')}</g>`, keys };
}
function keypadTarget(scene, k) { const b = scene.keys[k]; return [rect(b.cx - b.w / 2, b.cy - b.h / 2, b.w, b.h)]; }

module.exports = {
  NOTES, guitarScene, fretFor, staffScene, staffTarget, dartScene, dartTarget, footballScene, footballTarget,
  tennisScene, tennisTarget, keyboardScene, keyTarget, keypadScene, keypadTarget,
};
