// The circuit: a closed Catmull-Rom loop sampled into a dense polyline, with gates,
// kerbs on the outside of corners, trees, a grandstand and the start grid.
import { TRACK, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

const SAMPLES_PER_SEGMENT = 48;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export function buildTrack(seed) {
  const pts = TRACK.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j += 1) {
      const t = j / SAMPLES_PER_SEGMENT;
      samples.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
    }
  }
  const count = samples.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const length = cum[count];
  // Tangent + curvature per sample.
  const tangent = [];
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 2 + count) % count];
    const b = samples[(i + 2) % count];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    tangent.push({ x: dx / d, y: dy / d, angle: Math.atan2(dy, dx) });
  }
  for (let i = 0; i < count; i += 1) {
    const a = tangent[(i - 4 + count) % count].angle;
    const b = tangent[(i + 4) % count].angle;
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    curvature[i] = diff;
  }

  function wrapS(s) {
    s %= length;
    return s < 0 ? s + length : s;
  }
  function pointAt(s) {
    s = wrapS(s);
    const f = (s / length) * count;
    const i0 = Math.floor(f) % count;
    const i1 = (i0 + 1) % count;
    const frac = f - Math.floor(f);
    const a = samples[i0];
    const b = samples[i1];
    const t = tangent[i0];
    return {
      x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac,
      tx: t.x, ty: t.y, angle: t.angle,
      nx: -t.y, ny: t.x,
      curvature: curvature[i0],
      index: i0,
    };
  }
  function nearest(x, y, hintS) {
    let best = null;
    let bestD2 = Infinity;
    const search = (i0, i1) => {
      for (let i = i0; i <= i1; i += 1) {
        const idx = ((i % count) + count) % count;
        const p = samples[idx];
        const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d2 < bestD2) { bestD2 = d2; best = idx; }
      }
    };
    if (hintS !== undefined && hintS !== null) {
      const centre = Math.round((wrapS(hintS) / length) * count);
      search(centre - 200, centre + 200);
      // If the hint was stale (car far from the line), fall back to a full scan.
      if (bestD2 > (TRACK.halfWidth + 120) * (TRACK.halfWidth + 120)) { bestD2 = Infinity; best = null; search(0, count - 1); }
    } else search(0, count - 1);
    const p = samples[best];
    const t = tangent[best];
    const s = (best / count) * length;
    const dx = x - p.x;
    const dy = y - p.y;
    const along = dx * t.x + dy * t.y;
    const dist = Math.abs(dx * -t.y + dy * t.x);
    return { s: wrapS(s + along), dist, x: p.x, y: p.y, tx: t.x, ty: t.y, nx: -t.y, ny: t.x, angle: t.angle };
  }

  // Gates evenly spaced; the start line itself is at s = 0.
  const gates = [];
  for (let k = 0; k < TRACK.gates; k += 1) gates.push(((k + 0.5) / TRACK.gates) * length);

  // Kerbs: contiguous runs of strong curvature, on the outside of each corner.
  const kerbs = [];
  let run = null;
  const kerbAt = (i) => Math.abs(curvature[i]) > 0.009;
  for (let i = 0; i < count + 60; i += 1) {
    const idx = i % count;
    if (kerbAt(idx)) {
      if (!run) run = { start: idx, side: curvature[idx] > 0 ? 1 : -1 };
    } else if (run) {
      run.end = (idx - 1 + count) % count;
      if (((run.end - run.start + count) % count) > 4) kerbs.push(run);
      run = null;
    }
  }

  // Decorations, seeded so the track always looks the same.
  const rng = mulberry32(seed);
  const trees = [];
  for (let i = 0; i < 110; i += 1) {
    const s = rng() * length;
    const side = rng() < 0.5 ? -1 : 1;
    const off = TRACK.halfWidth + 55 + rng() * 260;
    const p = pointAt(s);
    const x = p.x + p.nx * side * off;
    const y = p.y + p.ny * side * off;
    if (x < 30 || x > WORLD.width - 30 || y < 30 || y > WORLD.height - 30) continue;
    trees.push({ x, y, r: 16 + rng() * 14, shade: rng() });
  }
  const tufts = [];
  for (let i = 0; i < 260; i += 1) {
    tufts.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 2 + rng() * 4, shade: rng() });
  }
  // Grandstand beside the start straight.
  const sp = pointAt(length * 0.015);
  const stand = {
    x: sp.x + sp.nx * (TRACK.halfWidth + 95), y: sp.y + sp.ny * (TRACK.halfWidth + 95),
    angle: sp.angle, w: 260, h: 64,
  };

  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const p of samples) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const bounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };

  // Start grid: two rows of two, just behind the line.
  const grid = [];
  for (let i = 0; i < 4; i += 1) {
    const s = length - 70 - Math.floor(i / 2) * 72;
    const p = pointAt(s);
    const lat = i % 2 === 0 ? -30 : 30;
    grid.push({ x: p.x + p.nx * lat, y: p.y + p.ny * lat, angle: p.angle, s });
  }
  const startPose = pointAt(0);

  return {
    samples, count, length, gates, kerbs, trees, tufts, stand, bounds, grid,
    startPose, pointAt, nearest, wrapS,
    halfWidth: TRACK.halfWidth,
  };
}
