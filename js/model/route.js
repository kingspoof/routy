/* The route: P are its points, S a simplified line, km its length, up the climbing, grade the gradient per cell. */
import { distanceKm, distanceToSegment, simplify } from './geometry.js';
import { app } from '../state.js';

export function buildRoute(name, pts) {
  // pts: [lon,lat,ele|null,km?]. Saved routes carry km, so a reload gives the same distances
  let km = 0,
    up = 0,
    ref = null;
  const raw = pts.map((p, i) => {
    if (i) km += distanceKm(pts[i - 1], p);
    if (p[3] != null) km = p[3];
    return [p[0], p[1], p[2], km];
  });
  const S = simplify(raw, 0.01),
    keep = new Set(S);
  let last = -1;
  const P = raw.filter((p) => {
    const k = keep.has(p) || p[3] - last >= 0.1;
    if (k) last = p[3];
    return k;
  });
  for (const p of P)
    if (p[2] != null) {
      if (ref == null) ref = p[2];
      if (p[2] > ref + 4) {
        up += p[2] - ref;
        ref = p[2];
      } else if (p[2] < ref - 4) ref = p[2];
    }
  return { name, P, S, km, up: ref == null ? null : up, grade: grades(P, km) };
}

export const CELL_KM = 0.1; // km
function grades(P, km) {
  // gradient per 100 m, from elevation averaged over 300 m so GPS noise is not climbing
  const E = P.filter((p) => p[2] != null),
    n = Math.ceil(km / CELL_KM);
  if (E.length < 2) return new Float32Array(n);
  const e = [];
  for (let i = 0, j = 0; i <= n; i++) {
    const k = Math.min(km, i * CELL_KM);
    while (j < E.length - 2 && E[j + 1][3] < k) j++;
    const a = E[j],
      b = E[j + 1],
      t = b[3] > a[3] ? Math.max(0, Math.min(1, (k - a[3]) / (b[3] - a[3]))) : 0;
    e.push(a[2] + t * (b[2] - a[2]));
  }
  const m = e.map((_, i) => {
    const w = e.slice(Math.max(0, i - 1), i + 2);
    return w.reduce((a, b) => a + b) / w.length;
  });
  return Float32Array.from({ length: n }, (_, i) => (m[i + 1] - m[i]) / (CELL_KM * 1000));
}

export function nearestOnRoute(lon, lat) {
  let best = [1e9];
  const S = app.route.S;
  for (let i = 1; i < S.length; i++) {
    const d = distanceToSegment([lon, lat], S[i - 1], S[i]);
    if (d[0] < best[0]) best = [d[0], S[i - 1][3] + d[1] * (S[i][3] - S[i - 1][3]), d[2]];
  }
  return { off: best[0] * 1000, km: best[1], side: best[2] };
}

/* Every time the route passes a point within max metres, closest first. Two passes count separately when they are
   at least 5 km apart along the route, and the route goes at least 500 m further away in between. */
export function passesOnRoute(lon, lat, max) {
  const S = app.route.S,
    near = [];
  for (let i = 1; i < S.length; i++) {
    const [d, t, side] = distanceToSegment([lon, lat], S[i - 1], S[i]);
    near.push({ off: d * 1000, km: S[i - 1][3] + t * (S[i][3] - S[i - 1][3]), side });
  }
  const leaves = (i, j) => {
    const edge = Math.max(near[i].off, near[j].off) / 1000 + 0.5;
    return S.slice(Math.min(i, j) + 1, Math.max(i, j) + 1).some((p) => distanceKm([lon, lat], p) > edge);
  };
  const picked = [];
  for (const i of [...near.keys()].filter((i) => near[i].off <= max).sort((a, b) => near[a].off - near[b].off))
    if (picked.every((j) => Math.abs(near[i].km - near[j].km) >= 5 && leaves(i, j))) picked.push(i);
  return picked.map((i) => near[i]);
}

export function positionAt(km, P = app.route.P) {
  let a = 0,
    b = P.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    P[m][3] <= km ? (a = m) : (b = m);
  }
  const t = P[b][3] > P[a][3] ? Math.min(1, Math.max(0, (km - P[a][3]) / (P[b][3] - P[a][3]))) : 0;
  return [P[a][0] + t * (P[b][0] - P[a][0]), P[a][1] + t * (P[b][1] - P[a][1])];
}

export function altitudeAt(km, E = app.route.P) {
  let a = 0,
    b = E.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    E[m][3] <= km ? (a = m) : (b = m);
  }
  if (E[a][2] == null || E[b][2] == null) return null;
  const t = E[b][3] > E[a][3] ? Math.min(1, Math.max(0, (km - E[a][3]) / (E[b][3] - E[a][3]))) : 0;
  return E[a][2] + t * (E[b][2] - E[a][2]);
}

export function isSameRoute(pts, T) {
  const G = buildRoute('', pts);
  if (Math.abs(G.km - T.km) > 0.5 || (G.up == null) !== (T.up == null)) return false;
  for (let k = 0; k <= G.km; k++)
    if (distanceKm(positionAt(k, G.P), positionAt(Math.min(k, T.km), T.P)) > 0.1) return false;
  return true;
}
