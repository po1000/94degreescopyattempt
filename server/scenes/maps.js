'use strict';
// Map scenes built from Natural Earth (world-atlas) and US Census (us-atlas) data.
// Every country/state is projected to scene coordinates once at startup, so the
// answer polygons are the exact same shapes the players see.
const d3 = require('d3-geo');
const topojson = require('topojson-client');
const world50 = require('world-atlas/countries-50m.json');
const usStates = require('us-atlas/states-albers-10m.json');

const r1 = (n) => Math.round(n * 10) / 10;

// Records the projected rings of one feature (d3 geoPath "context" interface).
function recorder() {
  let rings = [], cur = null;
  return {
    moveTo(x, y) { cur = [[x, y]]; rings.push(cur); },
    lineTo(x, y) { cur.push([x, y]); },
    closePath() {},
    arc() {},
    take() { const r = rings; rings = []; cur = null; return r; },
  };
}

function simplify(rings, tol) {
  const out = [];
  for (const ring of rings) {
    const kept = [ring[0]];
    for (let i = 1; i < ring.length; i++) {
      const last = kept[kept.length - 1];
      if (Math.hypot(ring[i][0] - last[0], ring[i][1] - last[1]) >= tol || i === ring.length - 1) kept.push(ring[i]);
    }
    if (kept.length < 3) continue;
    let a = 0;
    for (let i = 0, j = kept.length - 1; i < kept.length; j = i++) a += (kept[j][0] + kept[i][0]) * (kept[j][1] - kept[i][1]);
    if (Math.abs(a / 2) < 0.6) continue; // drop specks
    out.push(kept.map((p) => [r1(p[0]), r1(p[1])]));
  }
  return out;
}

const ringsToD = (rings) => rings.map((r) => 'M' + r.map((p) => p[0] + ',' + p[1]).join('L') + 'Z').join('');

function bboxSamples([lon0, lat0, lon1, lat1]) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const lon = lon0 + ((lon1 - lon0) * i) / 20, lat = lat0 + ((lat1 - lat0) * i) / 20;
    pts.push([lon, lat0], [lon, lat1], [lon0, lat], [lon1, lat]);
  }
  return { type: 'MultiPoint', coordinates: pts };
}

function buildWorldView({ id, w, h, projection, bbox, sphere }) {
  const pad = 6;
  if (sphere) projection.fitExtent([[pad, pad], [w - pad, h - pad]], { type: 'Sphere' });
  else projection.fitExtent([[pad, pad], [w - pad, h - pad]], bboxSamples(bbox));
  projection.clipExtent([[0, 0], [w, h]]);
  const rec = recorder();
  const path = d3.geoPath(projection, rec);
  const features = topojson.feature(world50, world50.objects.countries).features;
  const regions = {};
  let all = [];
  for (const f of features) {
    path(f);
    const rings = simplify(rec.take(), 0.7);
    if (!rings.length) continue;
    regions[f.properties.name] = rings;
    all = all.concat(rings);
  }
  let sphereSvg = '';
  if (sphere) {
    path({ type: 'Sphere' });
    const s = simplify(rec.take(), 1);
    sphereSvg = `<path d="${ringsToD(s)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="4 5"/>`;
  }
  const svg = `${sphereSvg}<path d="${ringsToD(all)}" fill="#fff" fill-rule="evenodd" stroke="#2b2233" stroke-width="0.8" stroke-linejoin="round"/>`;
  return { id, w, h, svg, regions, project: (lon, lat) => projection([lon, lat]) };
}

function buildUsaView() {
  const w = 975, h = 610;
  const rec = recorder();
  const path = d3.geoPath(null, rec);
  const features = topojson.feature(usStates, usStates.objects.states).features;
  const regions = {};
  let all = [];
  for (const f of features) {
    path(f);
    const rings = simplify(rec.take(), 0.6);
    regions[f.properties.name] = rings;
    all = all.concat(rings);
  }
  const svg = `<path d="${ringsToD(all)}" fill="#fff" fill-rule="evenodd" stroke="#2b2233" stroke-width="0.8" stroke-linejoin="round"/>`;
  // us-atlas "albers" files are pre-projected with exactly this projection.
  const proj = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);
  return { id: 'map-usa', w, h, svg, regions, project: (lon, lat) => proj([lon, lat]) };
}

let cache = null;
function getMapViews() {
  if (cache) return cache;
  cache = {
    world: buildWorldView({ id: 'map-world', w: 1000, h: 520, projection: d3.geoNaturalEarth1(), sphere: true }),
    europe: buildWorldView({
      id: 'map-europe', w: 1000, h: 860,
      projection: d3.geoAzimuthalEqualArea().rotate([-12, -52]),
      bbox: [-11, 35, 33, 70],
    }),
    africa: buildWorldView({
      id: 'map-africa', w: 900, h: 960,
      projection: d3.geoAzimuthalEqualArea().rotate([-18, -2]),
      bbox: [-18, -35, 52, 37],
    }),
    asia: buildWorldView({
      id: 'map-asia', w: 1000, h: 820,
      projection: d3.geoAzimuthalEqualArea().rotate([-95, -32]),
      bbox: [40, -8, 145, 55],
    }),
    southamerica: buildWorldView({
      id: 'map-southamerica', w: 760, h: 1000,
      projection: d3.geoAzimuthalEqualArea().rotate([60, 20]),
      bbox: [-82, -56, -34, 13],
    }),
    usa: buildUsaView(),
  };
  return cache;
}

module.exports = { getMapViews };
