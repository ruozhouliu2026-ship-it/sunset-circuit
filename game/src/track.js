// The circuit: a closed Catmull-Rom spline through TRACK_POINTS, sampled
// into a centreline, with the helpers the cars and the renderer need — the
// nearest sample to a point, the tangent and bend there, and whether a point
// is on the asphalt. Pure geometry; nothing here draws or knows the race.

import { FIELD, TRACK, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildCentreline() {
  const points = [];
  const count = TRACK_POINTS.length;
  for (let s = 0; s < count; s += 1) {
    const p0 = TRACK_POINTS[(s - 1 + count) % count];
    const p1 = TRACK_POINTS[s];
    const p2 = TRACK_POINTS[(s + 1) % count];
    const p3 = TRACK_POINTS[(s + 2) % count];
    for (let k = 0; k < TRACK.samplesPerSegment; k += 1) {
      points.push(catmullRom(p0, p1, p2, p3, k / TRACK.samplesPerSegment));
    }
  }
  // Cumulative distance along the loop, and the total length.
  const dist = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    dist.push(dist[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { points, dist, length: dist[points.length] };
}

const line = buildCentreline();
const N = line.points.length;

/** The number of centreline samples. */
export const SAMPLE_COUNT = N;

/** The circuit's total length, in pixels. */
export const TRACK_LENGTH = line.length;

function wrapIndex(i) {
  return ((i % N) + N) % N;
}

/** The centreline sample at index i (wrapped). */
export function sampleAt(i) {
  return line.points[wrapIndex(i)];
}

/** Distance along the loop at sample i (wrapped to [0, length)). */
export function distanceAt(i) {
  const j = wrapIndex(i);
  return line.dist[j];
}

/** The tangent angle of the centreline at sample i, in radians. */
export function tangentAt(i) {
  const a = sampleAt(i - 2);
  const b = sampleAt(i + 2);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/**
 * How sharply the track bends at sample i: the angle change per pixel,
 * positive for a left bend. Used by the rivals to brake early.
 */
export function bendAt(i) {
  const before = tangentAt(i - 6);
  const after = tangentAt(i + 6);
  let d = after - before;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d / Math.max(1, line.dist[wrapIndex(i + 6)] - line.dist[wrapIndex(i - 6)]);
}

/**
 * The centreline sample nearest (x, y): its index and its distance, in
 * pixels. A hint from the previous frame narrows the search; without one
 * the whole loop is scanned.
 */
export function nearestSample(x, y, hint = -1) {
  let best = -1;
  let bestD2 = Infinity;
  const consider = (i) => {
    const p = line.points[i];
    const dx = p.x - x;
    const dy = p.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  };
  if (hint >= 0) {
    for (let o = -40; o <= 40; o += 1) consider(wrapIndex(hint + o));
    if (bestD2 < 120 * 120) return { index: best, distance: Math.sqrt(bestD2) };
  }
  for (let i = 0; i < N; i += 1) consider(i);
  return { index: best, distance: Math.sqrt(bestD2) };
}

/** True when (x, y) is on the asphalt (within halfWidth of the centreline). */
export function onAsphalt(x, y, hint = -1) {
  return nearestSample(x, y, hint).distance <= TRACK.halfWidth;
}

/** The field's corners, for the renderer's backdrop. */
export const FIELD_CORNERS = [
  { x: 0, y: 0 },
  { x: FIELD.width, y: 0 },
  { x: FIELD.width, y: FIELD.height },
  { x: 0, y: FIELD.height },
];
