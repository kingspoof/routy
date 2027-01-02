/* The elevation profile. */
import { $ } from '../dom.js';
import { unsearchedBetween } from '../model/coverage.js';
import { nights } from '../model/night.js';
import { altitudeAt } from '../model/route.js';
import { arrival } from '../model/timing.js';
import { app } from '../state.js';
import { PAD_LEFT, PAD_RIGHT, SVG_NS, axisName, kmAtX, svgPen, visibleRange } from './chart.js';
import { cursorDrawers, goTo, setCursor } from './cursor.js';

export function drawProfile() {
  if (!app.route) return;
  const v = $('svg'),
    W = v.clientWidth,
    H = v.clientHeight;
  if (!W || !H) return;
  const mk = svgPen(v),
    [k0, k1] = visibleRange();
  v.replaceChildren();
  v.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const T0 = 4,
    B = H - 10,
    X = (k) => PAD_LEFT + ((k - k0) / (k1 - k0)) * (W - PAD_LEFT - PAD_RIGHT),
    cl = (k) => Math.max(k0, Math.min(k1, k)),
    E = app.route.P.filter((p) => p[2] != null);
  mk('rect', { x: PAD_LEFT, y: T0, width: W - PAD_LEFT - PAD_RIGHT, height: B - T0, fill: 'var(--plot)' });
  for (const [a, b] of nights)
    if (b > k0 && a < k1)
      mk('rect', { x: X(cl(a)), y: T0, width: Math.max(1, X(cl(b)) - X(cl(a))), height: B - T0, fill: 'var(--night)' });
  const ends = [];
  let sun = false,
    lo = 0,
    hi = 0,
    Y = null;
  if (E.length > 1) {
    lo = 1e9;
    hi = -1e9;
    for (const p of E) {
      lo = Math.min(lo, p[2]);
      hi = Math.max(hi, p[2]);
    }
    const top = Math.max(hi, lo + 50);
    Y = (e) => B - ((e - lo) / (top - lo)) * (B - T0 - 10);
    // exact height at both edges, so the line fills the chart even where the GPX has few points
    const edge = (k) => [0, 0, altitudeAt(k, E), k],
      V = [edge(k0), ...E.filter((p) => p[3] > k0 && p[3] < k1), edge(k1)],
      n = Math.max(1, Math.floor(V.length / W)),
      pt = [];
    for (let i = 0; i < V.length; i += n) pt.push(V[i]);
    if (pt.at(-1) !== V.at(-1)) pt.push(V.at(-1));
    const xy = pt.map((p) => `${X(p[3]).toFixed(1)},${Y(p[2]).toFixed(1)}`);
    mk('path', { d: `M${X(k0)},${B}L${xy.join('L')}L${X(k1)},${B}Z`, fill: 'var(--hill)', 'fill-opacity': 0.45 });
    mk('polyline', { points: xy.join(' '), fill: 'none', stroke: '#747b84', 'stroke-width': 1.2 });
    ends.push(
      [T0 + 14, mk('text', { x: PAD_LEFT - 7, y: T0 + 14, 'text-anchor': 'end' }, Math.round(hi) + ' m')],
      [B, mk('text', { x: PAD_LEFT - 7, y: B, 'text-anchor': 'end' }, Math.round(lo) + ' m')],
    );
  } else mk('text', { x: PAD_LEFT + 10, y: B / 2 }, 'No elevation in this GPX');
  axisName(mk, 'Altitude', (T0 + B) / 2);
  const df = mk('defs', {}),
    pat = document.createElementNS(SVG_NS, 'pattern');
  for (const [a, b] of [
    ['id', 'hatch'],
    ['width', 5],
    ['height', 5],
    ['patternUnits', 'userSpaceOnUse'],
    ['patternTransform', 'rotate(45)'],
  ])
    pat.setAttribute(a, b);
  const pr = document.createElementNS(SVG_NS, 'rect');
  pr.setAttribute('width', 2);
  pr.setAttribute('height', 5);
  pr.setAttribute('fill', 'var(--sunday)');
  pat.append(pr);
  df.append(pat);
  let a = null;
  for (let i = 0; i <= 400; i++) {
    const k = k0 + ((k1 - k0) * i) / 400,
      d = arrival(k).getDay() === 0;
    if (d && a == null) a = k;
    if (a != null && (!d || i === 400)) {
      sun = true;
      mk('rect', { x: X(a), y: T0, width: Math.max(1, X(k) - X(a)), height: 7, fill: 'url(#hatch)' });
      a = null;
    }
  }
  $('sun').hidden = !sun;
  for (const s of app.stops)
    if (s.km >= k0 && s.km <= k1)
      mk('line', {
        x1: X(s.km),
        x2: X(s.km),
        y1: 0,
        y2: B,
        stroke: `var(--${s.kind === 'water' ? 'water' : s.sid ? 'stop' : 'mute'})`,
        'stroke-width': 2,
      });
  if (app.shops.length)
    for (const k of unsearchedBetween(k0, k1))
      mk('rect', {
        x: X(cl(k[0][3])),
        y: B,
        width: X(cl(k.at(-1)[3])) - X(cl(k[0][3])),
        height: 5,
        fill: 'var(--todo)',
      });
  $('hint2').hidden = !(app.shops.length && app.unsearched);
  const g = mk('g', { 'pointer-events': 'none', visibility: 'hidden' }),
    add = svgPen(g),
    ln = add('line', { y1: 0, y2: B, stroke: 'var(--ink)' }),
    bg = add('rect', { x: 24, width: PAD_LEFT - 26, height: 18, fill: '#fff' }),
    tx = add('text', { class: 'v', x: PAD_LEFT - 7, 'text-anchor': 'end' });
  cursorDrawers.p = (k) => {
    const on = k != null && k >= k0 && k <= k1;
    for (const [, e] of ends) e.setAttribute('visibility', 'visible');
    g.setAttribute('visibility', on ? 'visible' : 'hidden');
    if (!on) return;
    ln.setAttribute('x1', X(k));
    ln.setAttribute('x2', X(k));
    const m = altitudeAt(k);
    if (m != null && Y) {
      const y = Math.max(T0 + 14, Math.min(B, Y(m) + 4));
      bg.setAttribute('y', y - 13);
      tx.setAttribute('y', y);
      tx.textContent = Math.round(m) + ' m';
      for (const [q, e] of ends) if (Math.abs(q - y) < 17) e.setAttribute('visibility', 'hidden');
    }
  };
  cursorDrawers.p(app.cursorKm ?? app.focusKm);
  v.onmousemove = (e) => setCursor(kmAtX(v, e));
  v.onmouseleave = () => setCursor(null);
  v.onclick = (e) => goTo(kmAtX(v, e));
}
