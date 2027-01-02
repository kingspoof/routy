/* Reads the points of a GPX file. */
import { distanceKm } from './geometry.js';

const length = (pts) => pts.reduce((km, p, i) => (i ? km + distanceKm(pts[i - 1], p) : 0), 0);

/* Returns { pts, note }. Tracks that continue where the last one ended are stages and are joined. Otherwise they are
   separate rides or variants: only the longest is used, and the note says so. Gaps inside one track stay joined. */
export function parseGpx(txt) {
  const d = new DOMParser().parseFromString(txt, 'text/xml');
  if (d.getElementsByTagName('parsererror').length) throw Error('This is not a readable GPX file.');
  const tags = (node, t) => Array.from(node.getElementsByTagNameNS('*', t));
  const read = (line, point) =>
    tags(d, line)
      .map((n) => tags(n, point).map(toPoint).filter(isValid))
      .filter((pts) => pts.length > 1);
  let lines = read('trk', 'trkpt');
  if (!lines.length) lines = read('rte', 'rtept');
  if (!lines.length) throw Error('This GPX has no track or route in it.');

  const rides = [];
  for (const pts of lines) {
    const last = rides.at(-1);
    if (last && continues(last, pts)) last.push(...pts);
    else rides.push([...pts]);
  }
  const pts = rides.reduce((a, b) => (length(b) > length(a) ? b : a));
  return {
    pts,
    note:
      rides.length > 1
        ? `This GPX has ${rides.length} separate tracks. Only the longest is used, ${length(pts).toFixed(0)} km.`
        : '',
  };
}

// starts within 1 km of the end. After a loop that is also its start, so the next track is rather another variant
const continues = (a, b) => distanceKm(a.at(-1), b[0]) <= 1 && distanceKm(a[0], a.at(-1)) > 1;

function toPoint(n) {
  const e = n.getElementsByTagNameNS('*', 'ele')[0],
    v = e ? parseFloat(e.textContent) : NaN;
  const at = (name) => parseFloat(n.getAttribute(name));
  return [at('lon'), at('lat'), Number.isFinite(v) ? v : null];
}
const isValid = (p) => Number.isFinite(p[0]) && Number.isFinite(p[1]);
