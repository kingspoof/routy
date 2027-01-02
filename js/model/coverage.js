/* Which parts of the route were searched for shops and which are still to do. */
import { simplify } from './geometry.js';
import { positionAt } from './route.js';
import { app } from '../state.js';

export function routeParts() {
  const line = simplify(app.route.P, 0.08),
    out = [];
  let c = [line[0]];
  for (let i = 1; i < line.length; i++) {
    c.push(line[i]);
    if (line[i][3] - c[0][3] > 25 || c.length > 80) {
      out.push(c);
      c = [line[i]];
    }
  }
  if (c.length > 1) out.push(c);
  return out;
}

export const partLength = (k) => Math.max(0, k.at(-1)[3] - k[0][3]);
export const unsearchedBetween = (a, b) => (app.unsearched || []).filter((k) => k[0][3] < b && k.at(-1)[3] > a); // again: plan again once the parts are in
export const unsearchedText = () => {
  const o = [];
  for (const k of [...app.unsearched].sort((a, b) => a[0][3] - b[0][3])) {
    const a = Math.round(k[0][3]),
      b = Math.round(k.at(-1)[3]);
    if (o.length && a <= o.at(-1)[1]) o.at(-1)[1] = b;
    else o.push([a, b]);
  }
  return o.map((x) => x.join('\u2013')).join(', ');
};
/* The first stretch between a and b that was not yet searched as far as m metres, closest to km w */
export function nextWidePart(a, b, m, w) {
  let o = [[a, b]];
  for (const [x, y, r] of app.wideSearched)
    if (r >= m)
      o = o.flatMap(([a, b]) =>
        [
          [a, Math.min(b, x)],
          [Math.max(a, y), b],
        ].filter(([a, b]) => b - a > 2),
      );
  o = o.flatMap(([a, b]) => {
    const n = Math.ceil((b - a) / 30);
    return [...Array(n)].map((_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]);
  });
  const far = ([a, b]) => Math.max(0, a - w, w - b);
  const q = o.sort((a, b) => far(a) - far(b))[0];
  if (!q) return null;
  const p = (k) => [...positionAt(k), null, k],
    k = simplify([p(q[0]), ...app.route.P.filter((p) => p[3] > q[0] && p[3] < q[1]), p(q[1])], 0.15);
  k.far = m;
  return k;
}
