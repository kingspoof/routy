/* Distances between points. A point is [lon, lat, altitude, km]. */

export const RAD = Math.PI / 180;
export const distanceKm = (a, b) => {
  const x = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * RAD),
    y = b[1] - a[1];
  return Math.hypot(x, y) * 111.195;
};
export function distanceToSegment(p, a, b) {
  // km distance, fraction along, side
  const c = Math.cos(p[1] * RAD),
    k = 111.195,
    ax = (a[0] - p[0]) * c * k,
    ay = (a[1] - p[1]) * k,
    dx = (b[0] - a[0]) * c * k,
    dy = (b[1] - a[1]) * k,
    l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
  return [Math.hypot(ax + t * dx, ay + t * dy), t, dx * -ay - dy * -ax > 0 ? 'left' : 'right'];
}

export function simplify(pts, tol) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let m = 0,
      mi = 0;
    for (let i = a + 1; i < b; i++) {
      const d = distanceToSegment(pts[i], pts[a], pts[b])[0];
      if (d > m) {
        m = d;
        mi = i;
      }
    }
    if (mi && (m > tol || b - a > 2000)) {
      keep[mi] = 1;
      st.push([a, mi], [mi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
