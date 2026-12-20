'use strict';
// Shapes used as answer targets, all in the scene's viewBox coordinates.
//   { type: 'poly',    rings: [[[x,y],...], ...] }   even-odd fill (holes work)
//   { type: 'circle',  cx, cy, r }
//   { type: 'ellipse', cx, cy, rx, ry }
//   { type: 'xband',   x0, x1, y0, y1 }               only horizontal distance counts

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx - px, cy = ay + t * dy - py;
  return Math.sqrt(cx * cx + cy * cy);
}

function pointInRings(px, py, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

function shapeDistance(shape, x, y) {
  switch (shape.type) {
    case 'poly': {
      if (pointInRings(x, y, shape.rings)) return 0;
      let best = Infinity;
      for (const ring of shape.rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const d = segDist(x, y, ring[j][0], ring[j][1], ring[i][0], ring[i][1]);
          if (d < best) best = d;
        }
      }
      return best;
    }
    case 'circle':
      return Math.max(0, Math.hypot(x - shape.cx, y - shape.cy) - shape.r);
    case 'ellipse': {
      const dx = x - shape.cx, dy = y - shape.cy;
      const n = (dx * dx) / (shape.rx * shape.rx) + (dy * dy) / (shape.ry * shape.ry);
      if (n <= 1) return 0;
      return Math.hypot(dx, dy) * (1 - 1 / Math.sqrt(n));
    }
    case 'xband':
      if (x < shape.x0) return shape.x0 - x;
      if (x > shape.x1) return x - shape.x1;
      return 0;
    case 'yband': // only vertical distance counts (e.g. notes on a music staff)
      if (y < shape.y0) return shape.y0 - y;
      if (y > shape.y1) return y - shape.y1;
      return 0;
    default:
      throw new Error('unknown shape ' + shape.type);
  }
}

function targetDistance(shapes, x, y) {
  let best = Infinity;
  for (const s of shapes) best = Math.min(best, shapeDistance(s, x, y));
  return best;
}

// Temperature in degrees, 0..100. 100 means the pin is on the answer.
// `size` is the size of the picture. The temperature falls smoothly with distance and reaches 0
// three-quarters of the way across the picture, e.g. ~13% of the picture away is about 70 degrees.
function temperature(distance, size) {
  if (distance <= 0) return 100;
  const x = Math.min(1, distance / (0.75 * size));
  return Math.max(0, Math.min(99, Math.round(99 * Math.pow(1 - x, 1.8))));
}

// Points for a whole round, from all of a player's pins ({ temp, t } with t = ms since the start).
// Finding the answer (100 degrees) always beats not finding it:
//   found it       -> 600..1000 points, depending on how quickly they first reached 100 degrees
//   didn't find it -> up to ~540 points for their hottest pin, a little less the later it came
function roundScore(pins, limitMs) {
  const frac = (t) => Math.max(0, Math.min(1, t / limitMs));
  let firstHit = null;
  for (const p of pins) if (p.temp === 100 && (!firstHit || p.t < firstHit.t)) firstHit = p;
  if (firstHit) return { points: Math.round(600 + 400 * (1 - frac(firstHit.t))), pin: firstHit };
  let best = null, bestPts = 0;
  for (const p of pins) {
    const pts = Math.round(550 * (p.temp / 100) ** 2 * (1 - 0.3 * frac(p.t)));
    if (!best || pts > bestPts) { best = p; bestPts = pts; }
  }
  return { points: bestPts, pin: best };
}

// A point well inside a ring (coarse "pole of inaccessibility"), for placing the answer marker.
function interiorPoint(rings) {
  let biggest = null, bigArea = -1;
  for (const r of rings) {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
    a = Math.abs(a / 2);
    if (a > bigArea) { bigArea = a; biggest = r; }
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of biggest) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const steps = 40;
  let best = [(minX + maxX) / 2, (minY + maxY) / 2], bestD = -1;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const x = minX + ((maxX - minX) * i) / steps, y = minY + ((maxY - minY) * j) / steps;
      if (!pointInRings(x, y, rings)) continue;
      let d = Infinity;
      for (const ring of rings) {
        for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
          d = Math.min(d, segDist(x, y, ring[b][0], ring[b][1], ring[a][0], ring[a][1]));
        }
      }
      if (d > bestD) { bestD = d; best = [x, y]; }
    }
  }
  return best;
}

function shapeCenter(shape) {
  switch (shape.type) {
    case 'poly': return interiorPoint(shape.rings);
    case 'circle':
    case 'ellipse': return [shape.cx, shape.cy];
    case 'xband':
    case 'yband': return [(shape.x0 + shape.x1) / 2, (shape.y0 + shape.y1) / 2];
  }
}

// SVG markup for highlighting the answer during the reveal.
function shapeSvg(shape) {
  const r1 = (n) => Math.round(n * 10) / 10;
  switch (shape.type) {
    case 'poly':
      return `<path fill-rule="evenodd" d="${shape.rings.map((r) => 'M' + r.map((p) => r1(p[0]) + ',' + r1(p[1])).join('L') + 'Z').join('')}"/>`;
    case 'circle':
      return `<circle cx="${r1(shape.cx)}" cy="${r1(shape.cy)}" r="${r1(shape.r)}"/>`;
    case 'ellipse':
      return `<ellipse cx="${r1(shape.cx)}" cy="${r1(shape.cy)}" rx="${r1(shape.rx)}" ry="${r1(shape.ry)}"/>`;
    case 'xband':
    case 'yband':
      return `<rect x="${r1(shape.x0)}" y="${r1(shape.y0)}" width="${r1(Math.max(2, shape.x1 - shape.x0))}" height="${r1(Math.max(2, shape.y1 - shape.y0))}"/>`;
  }
}

module.exports = { targetDistance, temperature, roundScore, shapeCenter, shapeSvg, pointInRings };
