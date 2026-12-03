// The coast circuit: a closed Catmull-Rom spline through the control points
// in config.js, sampled into a dense centreline. Everything about racing on
// the track — where the asphalt is, how sharp a corner is, how far along a
// car has travelled — is answered from these samples.
import { TRACK, BOOST_PADS, DECOR } from './config.js';
import { makeRandom } from './random.js';

/** One Catmull-Rom step between four control points. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/** Sample the closed spline into evenly spaced centreline points. */
function sampleCentreline(points, count) {
  const raw = [];
  const n = points.length;
  const perSegment = Math.max(8, Math.floor(count / n));
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < perSegment; j += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  // Resample by arc length so one sample is one fixed step along the track.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const step = total / count;
  const out = [];
  let seg = 0;
  for (let i = 0; i < count; i += 1) {
    const d = i * step;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg += 1;
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    const segLen = cum[seg + 1] - cum[seg] || 1;
    const t = (d - cum[seg]) / segLen;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { points: out, length: total };
}

/**
 * Build the track: centreline samples with heading and curvature, the
 * checkered start line at sample 0, boost pads, and the scenery beside it.
 */
export function buildTrack(seed) {
  const { points, length } = sampleCentreline(TRACK.points, TRACK.samples);
  const n = points.length;
  const heading = new Array(n);
  const curvature = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    heading[i] = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    const turn = heading[(i + 1) % n] - heading[(i - 1 + n) % n];
    const wrapped = Math.atan2(Math.sin(turn), Math.cos(turn));
    curvature[i] = wrapped / (2 * (length / n));
  }
  const step = length / n;
  const pads = BOOST_PADS.map((fraction) => {
    const index = Math.floor(fraction * n) % n;
    return { index, x: points[index][0], y: points[index][1], angle: heading[index] };
  });

  // Scenery: palms and rocks kept clear of the asphalt, stands by the start.
  const rng = makeRandom(seed);
  const props = [];
  let guard = 0;
  while (props.length < DECOR.palms + DECOR.rocks && guard < 4000) {
    guard += 1;
    const x = 60 + rng() * 2680;
    const y = 60 + rng() * 1780;
    const near = nearestSample(points, x, y);
    const d = Math.hypot(points[near][0] - x, points[near][1] - y);
    if (d < TRACK.halfWidth + TRACK.runoff + 26) continue;
    props.push({
      kind: props.length < DECOR.palms ? 'palm' : 'rock',
      x,
      y,
      size: 14 + rng() * 18,
      phase: rng() * Math.PI * 2,
    });
  }
  const stands = [];
  for (let i = 0; i < DECOR.stands; i += 1) {
    const index = Math.floor(((i + 0.5) / DECOR.stands) * n);
    const nx = Math.cos(heading[index] + Math.PI / 2);
    const ny = Math.sin(heading[index] + Math.PI / 2);
    const side = i % 2 === 0 ? 1 : -1;
    stands.push({
      x: points[index][0] + nx * side * (TRACK.halfWidth + 150),
      y: points[index][1] + ny * side * (TRACK.halfWidth + 150),
      angle: heading[index],
    });
  }
  return { points, heading, curvature, length, step, count: n, pads, props, stands };
}

/** Brute-force nearest sample — fine for one-off queries like decor. */
export function nearestSample(points, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const d = (points[i][0] - x) ** 2 + (points[i][1] - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Nearest sample to (x, y), searching only around `hint` — the caller's last
 * known sample — so per-frame progress tracking stays cheap and never jumps
 * across the circuit. Returns the sample index.
 */
export function nearestSampleNear(track, x, y, hint) {
  const n = track.count;
  const window = 48;
  let best = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (hint + k + n) % n;
    const d = (track.points[i][0] - x) ** 2 + (track.points[i][1] - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Signed distance of a point from the centreline at sample `i`. */
export function lateralOffset(track, i, x, y) {
  const p = track.points[i];
  const nx = Math.cos(track.heading[i] + Math.PI / 2);
  const ny = Math.sin(track.heading[i] + Math.PI / 2);
  return (x - p[0]) * nx + (y - p[1]) * ny;
}

/** True when (x, y) is on the asphalt at sample `i`. */
export function onTrack(track, i, x, y) {
  return Math.abs(lateralOffset(track, i, x, y)) <= TRACK.halfWidth;
}

/** Distance along the track in pixels for sample `i`. */
export function sampleDistance(track, i) {
  return i * track.step;
}
