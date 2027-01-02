/* The carbs and water strips under the elevation profile. */
import { settings } from '../settings.js';
import { FUEL_NAMES } from '../config.js';
import { $ } from '../dom.js';
import { amount } from '../format.js';
import { nights } from '../model/night.js';
import { emptyZones, supplies, supplyAt } from '../model/supplies.js';
import { rideHours } from '../model/timing.js';
import { app } from '../state.js';
import { PAD_LEFT, PAD_RIGHT, axisName, kmAtX, svgPen, visibleRange } from './chart.js';
import { cursorDrawers, goTo, setCursor } from './cursor.js';

export function drawStrips() {
  if (!app.route || !supplies.c.length) return;
  const v = $('fsvg'),
    W = v.clientWidth,
    H = v.clientHeight;
  if (!W || !H) return;
  const mk = svgPen(v),
    [k0, k1] = visibleRange(),
    X = (k) => PAD_LEFT + ((k - k0) / (k1 - k0)) * (W - PAD_LEFT - PAD_RIGHT),
    cl = (k) => Math.max(k0, Math.min(k1, k)),
    rowH = (H - 4) / 2,
    marks = [];
  v.replaceChildren();
  v.setAttribute('viewBox', `0 0 ${W} ${H}`);
  ['c', 'w'].forEach((x, n) => {
    const T0 = n * (rowH + 4),
      B = T0 + rowH - 2,
      [p, q] = supplies[x],
      top = Math.max(x === 'c' ? 50 : 0.5, ...p.legs.map((g) => g.l)),
      Y = (l) => B - Math.min(1, l / top) * (rowH - 8),
      c = `var(--${x === 'c' ? 'carb' : 'water'})`;
    mk('rect', { x: PAD_LEFT, y: T0, width: W - PAD_LEFT - PAD_RIGHT, height: B - T0, fill: 'var(--plot)' });
    for (const [a, b] of nights)
      if (b > k0 && a < k1)
        mk('rect', {
          x: X(cl(a)),
          y: T0,
          width: Math.max(1, X(cl(b)) - X(cl(a))),
          height: B - T0,
          fill: 'var(--night)',
        });
    const path = (o) => {
      const pt = [];
      for (const g of o.legs) {
        if (g.b < k0 || g.a > k1) continue;
        const a = cl(g.a),
          b = cl(g.b),
          m = Math.max(1, Math.ceil((X(b) - X(a)) / 4)),
          ks = [];
        for (let i = 0; i <= m; i++) ks.push(a + ((b - a) * i) / m);
        if (g.z != null && g.z > a && g.z < b) {
          ks.push(g.z);
          ks.sort((a, b) => a - b);
        }
        for (const k of ks)
          pt.push(`${X(k).toFixed(1)},${Y(Math.max(0, g.l - g.rate * (rideHours(k) - rideHours(g.a)))).toFixed(1)}`);
      }
      return pt;
    };
    const pt = path(p);
    mk('path', { d: `M${X(k0)},${B}L${pt.join('L')}L${X(k1)},${B}Z`, fill: c, 'fill-opacity': 0.3 });
    const zs = emptyZones(p);
    for (const [a, b] of zs)
      if (b > k0 && a < k1) {
        const l = X(cl(a)),
          w = Math.max(2, X(cl(b)) - l);
        mk('rect', { x: l, y: T0, width: w, height: B - T0, fill: 'var(--red)', 'fill-opacity': 0.2 });
        mk('rect', { x: l, y: B - 4, width: w, height: 4, fill: 'var(--red)' });
      }
    if (settings.slower > 0) {
      for (const [a, b] of emptyZones(q))
        if (b > k0 && a < k1)
          mk('rect', {
            x: X(cl(a)),
            y: B - 1.5,
            width: Math.max(2, X(cl(b)) - X(cl(a))),
            height: 3,
            fill: 'var(--slow)',
          });
      mk('polyline', {
        points: path(q).join(' '),
        fill: 'none',
        stroke: 'var(--slow)',
        'stroke-width': 1.5,
        'stroke-dasharray': '4 3',
      });
    }
    mk('polyline', { points: pt.join(' '), fill: 'none', stroke: c, 'stroke-width': 1.8 });
    for (const s of app.stops)
      if (s.km >= k0 && s.km <= k1)
        mk('line', {
          x1: X(s.km),
          x2: X(s.km),
          y1: n ? T0 - 4 : 0,
          y2: B,
          stroke: `var(--${s.kind === 'water' ? 'water' : s.sid ? 'stop' : 'mute'})`,
          'stroke-opacity': 0.7,
        });
    for (const [a, b] of zs)
      if (a >= k0 && a < k1 && X(cl(b)) - X(a) > 104)
        mk(
          'text',
          {
            x: X(a) + 5,
            y: T0 + 15,
            style: 'fill:var(--red);font-weight:600;paint-order:stroke;stroke:#fff;stroke-width:3px',
          },
          'empty from km ' + a.toFixed(0),
        );
    axisName(mk, FUEL_NAMES[x], (T0 + B) / 2);
    const hi = mk('text', { x: PAD_LEFT - 7, y: T0 + 13, 'text-anchor': 'end' }, amount[x](top)),
      lo = mk('text', { x: PAD_LEFT - 7, y: B, 'text-anchor': 'end' }, '0');
    const now = mk('text', {
      class: 'v',
      x: PAD_LEFT - 7,
      y: (T0 + B) / 2 + 5,
      'text-anchor': 'end',
      visibility: 'hidden',
    });
    marks.push((k) => {
      const on = k != null;
      now.setAttribute('visibility', on ? 'visible' : 'hidden');
      for (const e of [hi, lo]) e.setAttribute('visibility', on ? 'hidden' : 'visible');
      if (on) now.textContent = amount[x](supplyAt(p, k));
    });
  });
  const ln = mk('line', { y1: 0, y2: H, stroke: 'var(--ink)', 'pointer-events': 'none' });
  cursorDrawers.f = (k) => {
    const on = k != null && k >= k0 && k <= k1;
    ln.setAttribute('visibility', on ? 'visible' : 'hidden');
    if (on) {
      ln.setAttribute('x1', X(k));
      ln.setAttribute('x2', X(k));
    }
    for (const m of marks) m(on ? k : null);
  };
  cursorDrawers.f(app.cursorKm ?? app.focusKm);
  v.onmousemove = (e) => setCursor(kmAtX(v, e));
  v.onmouseleave = () => setCursor(null);
  v.onclick = (e) => goTo(kmAtX(v, e));
}
