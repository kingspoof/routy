/* The time graph: km across, clock time up. Light bar: opening hours. Dark part: open while you could be there. */
import { addStop } from '../actions/add-stop.js';
import { $, el } from '../dom.js';
import { clock, dayAndTime, duration } from '../format.js';
import { unsearchedBetween } from '../model/coverage.js';
import { openChance, parsedHours } from '../model/hours.js';
import { isChain, placeNote, visibleShops } from '../model/places.js';
import { positionAt } from '../model/route.js';
import { arrival, arrivalRange, arrivalText, rideHours } from '../model/timing.js';
import { app } from '../state.js';
import { PAD_LEFT, PAD_RIGHT, axisName, kmAtX, svgPen, visibleRange } from './chart.js';
import { cursorDrawers, goTo, setCursor } from './cursor.js';

let pinnedTip = null;
export function drawTimeGraph() {
  if (!app.route) return;
  const v = $('gsvg'),
    W = v.clientWidth,
    H = v.clientHeight;
  if (!W || !H) return;
  const mk = svgPen(v),
    [k0, k1] = visibleRange();
  $('pan').hidden = k0 === 0 && k1 === app.route.km;
  $('pl').disabled = k0 <= 0;
  $('pr').disabled = k1 >= app.route.km;
  v.replaceChildren();
  v.setAttribute('viewBox', `0 0 ${W} ${H}`);
  $('tip').hidden = true;
  pinnedTip = null;
  const L = PAD_LEFT,
    Rr = PAD_RIGHT,
    T = 24,
    B = H - 38;
  const pad = Math.max(1, ((arrival(k1, 0, 1) - arrival(k0, 0, -1)) / 36e5) * 0.06) * 36e5,
    t0 = +arrival(k0, 0, -1) - pad,
    t1 = +arrival(k1, 0, 1) + pad,
    X = (k) => L + ((k - k0) / (k1 - k0)) * (W - L - Rr),
    Y = (t) => B - ((Math.min(t1, Math.max(t0, t)) - t0) / (t1 - t0)) * (B - T);
  mk('rect', { x: L, y: T, width: W - L - Rr, height: B - T, fill: 'var(--plot)' });
  axisName(mk, 'Clock time', (T + B) / 2);
  // night, taken at the middle of what is shown
  const mid = positionAt((k0 + k1) / 2),
    down = (t) =>
      window.SunCalc
        ? SunCalc.getPosition(new Date(t), mid[1], mid[0]).altitude < -0.0145
        : ((h) => h >= 21 || h < 6)(new Date(t).getHours());
  let n = null;
  for (let i = 0; i <= 200; i++) {
    const t = t0 + ((t1 - t0) * i) / 200,
      d = down(t);
    if (d && n == null) n = t;
    if (n != null && (!d || i === 200)) {
      mk('rect', { x: L, y: Y(t), width: W - L - Rr, height: Y(n) - Y(t), fill: 'var(--night)' });
      if (Y(n) - Y(t) > 34)
        mk(
          'text',
          { transform: `translate(${W - Rr + 12} ${(Y(n) + Y(t)) / 2}) rotate(90)`, 'text-anchor': 'middle' },
          'Dark',
        );
      n = null;
    }
  }
  const hs = [1, 2, 3, 4, 6, 12].find((h) => (t1 - t0) / 36e5 / h <= (B - T) / 26) || 24,
    d = new Date(t0);
  d.setMinutes(0, 0, 0);
  let lastDay = '';
  for (; +d <= t1; d.setHours(d.getHours() + 1)) {
    if (+d < t0 || d.getHours() % hs) continue;
    const y = Y(+d);
    mk('line', { x1: L, x2: W - Rr, y1: y, y2: y, stroke: 'var(--grid)' });
    const dn = dayAndTime(d).slice(0, 3);
    mk(
      'text',
      { x: L - 7, y: y + 4, 'text-anchor': 'end', class: dn !== lastDay ? 'v' : '' },
      (dn !== lastDay ? dn + ' ' : '') + clock(d),
    );
    lastDay = dn;
  }
  const ticks = [],
    step = [5, 10, 25, 50, 100, 200, 500].find((q) => (k1 - k0) / q <= (W - L) / 72) || 1000;
  for (let k = Math.ceil(k0 / step) * step; k <= k1; k += step) {
    mk('line', { x1: X(k), x2: X(k), y1: B, y2: B + 5, stroke: '#aeb3ba' });
    ticks.push(
      [X(k), mk('text', { x: X(k), y: B + 17, 'text-anchor': 'middle', class: 'v' }, 'km ' + k)],
      [X(k), mk('text', { x: X(k), y: B + 32, 'text-anchor': 'middle' }, duration(rideHours(k)))],
    );
  }
  if (app.shops.length)
    for (const k of unsearchedBetween(k0, k1)) {
      const a = Math.max(k0, k[0][3]),
        b = Math.min(k1, k.at(-1)[3]);
      mk('rect', { x: X(a), y: B - 5, width: X(b) - X(a), height: 5, fill: 'var(--todo)' });
    }
  // the ride: extra points at each stop so its waiting time shows as a step
  const ks = [];
  for (let i = 0; i <= 120; i++) ks.push(k0 + ((k1 - k0) * i) / 120);
  for (const s of app.stops) if (s.km > k0 && s.km < k1) ks.push(s.km, s.km + 1e-4);
  ks.sort((a, b) => a - b);
  const path = (j) => ks.map((k) => `${X(k).toFixed(1)},${Y(+arrival(k, 0, j)).toFixed(1)}`);
  for (const [j, c] of [
    [-1, 'var(--fast)'],
    [1, 'var(--slow)'],
  ])
    mk('polygon', { points: [...path(j), ...path(0).reverse()].join(' '), fill: c, 'fill-opacity': 0.42 });
  // your stops, then the best few candidates in each part of the route
  const show = app.stops
      .filter((s) => s.km >= k0 && s.km <= k1)
      .map((s) => ({ s, own: true, q: s.sid ? openChance(s, s.id) : null })),
    clear = (k, g) => show.every((o) => Math.abs(X(o.s.km) - X(k)) >= g),
    bins = Math.max(4, Math.floor((W - L) / 70)),
    cand = [];
  for (const s of visibleShops())
    if (s.kind !== 'water' && s.sh !== 0 && s.km >= k0 && s.km <= k1 && !app.stops.some((x) => x.sid === s.id)) {
      const q = openChance(s);
      if (!q.closed)
        cand.push({
          s,
          q,
          bin: Math.min(bins - 1, Math.floor(((s.km - k0) / (k1 - k0)) * bins)),
          p:
            (q.ch == null ? 1.2 : (1 - q.ch) * 3) +
            s.off / 1200 +
            (s.kind === 'supermarket' ? 0 : 0.15) +
            (isChain(s) ? 0 : 0.6),
        });
    }
  cand.sort((a, b) => a.p - b.p);
  const used = {};
  for (const c of cand)
    if ((used[c.bin] || 0) < 2 && clear(c.s.km, 12)) {
      used[c.bin] = (used[c.bin] || 0) + 1;
      show.push(c);
    }
  for (const s of app.stops)
    if (s.km >= k0 && s.km <= k1)
      mk('line', {
        x1: X(s.km),
        x2: X(s.km),
        y1: T,
        y2: H,
        stroke: `var(--${s.kind === 'water' ? 'water' : s.sid ? 'stop' : 'mute'})`,
        'stroke-opacity': 0.55,
      });
  for (const o of show) {
    const { s, q } = o;
    if ((o.own && !s.sid) || s.kind === 'water') continue;
    const x = X(s.km);
    let iv = null;
    if (q.ch != null)
      try {
        iv = parsedHours.get($('cc').value + s.oh).getOpenIntervals(new Date(t0), new Date(t1));
      } catch (e) {}
    if (!iv) {
      mk('line', {
        x1: x,
        x2: x,
        y1: Y(+arrival(s.km, s.id || 0, 1)) - 12,
        y2: Y(+arrival(s.km, s.id || 0, -1)) + 12,
        stroke: 'var(--mute)',
        'stroke-width': 2,
        'stroke-dasharray': '3 4',
      });
      continue;
    }
    const id = o.own ? s.id : 0,
      a = +arrival(s.km, id, -1),
      b = +arrival(s.km, id, 1);
    for (const i of iv) {
      mk('rect', {
        x: x - 4,
        y: Y(+i[1]),
        width: 8,
        height: Math.max(1, Y(+i[0]) - Y(+i[1])),
        rx: 3,
        fill: 'var(--open)',
        'fill-opacity': 0.28,
      });
      const p = Math.max(a, +i[0]),
        r = Math.min(b, +i[1]);
      if (r >= p)
        mk('rect', { x: x - 4, y: Y(r) - 1, width: 8, height: Math.max(3, Y(p) - Y(r) + 2), fill: 'var(--open)' });
    }
  }
  mk('polyline', {
    points: path(0).join(' '),
    fill: 'none',
    stroke: 'var(--ink)',
    'stroke-width': 2,
    'pointer-events': 'none',
  });
  let lx = -99;
  app.stops.forEach((s, i) => {
    if (s.km < k0 || s.km > k1) return;
    const x = X(s.km),
      y = Y(+arrival(s.km, s.id)),
      w = i > 8 ? 24 : 18;
    mk('rect', {
      x: x - w / 2,
      y: y - 9,
      width: w,
      height: 18,
      rx: 4,
      fill: `var(--${s.kind === 'water' ? 'water' : s.sid ? 'stop' : 'mute'})`,
      stroke: '#fff',
      'stroke-width': 1.5,
    });
    mk('text', { x, y: y + 4.5, 'text-anchor': 'middle', style: 'fill:#fff;font-weight:600;font-size:13px' }, i + 1);
    const q = s.sid ? openChance(s, s.id) : null;
    if (q?.ch != null && x - lx > 40) {
      mk('text', { x, y: T - 7, class: 'v', 'text-anchor': 'middle' }, Math.round(q.ch * 100) + '%');
      lx = x;
    }
  });
  const g = mk('g', { 'pointer-events': 'none', visibility: 'hidden' }),
    put = svgPen(g),
    ln = put('line', { y1: T, y2: H, stroke: 'var(--ink)' }),
    bg = put('rect', { y: B + 3, width: 150, height: 33, fill: '#fff' }),
    tA = put('text', { class: 'v', y: B + 17, 'text-anchor': 'middle' }),
    tB = put('text', { y: B + 32, 'text-anchor': 'middle' });
  cursorDrawers.g = (k) => {
    const on = k != null && k >= k0 && k <= k1,
      c = on ? Math.max(78, Math.min(W - 78, X(k))) : 0;
    for (const [q, e] of ticks) e.setAttribute('visibility', on && Math.abs(q - c) < 100 ? 'hidden' : 'visible');
    g.setAttribute('visibility', on ? 'visible' : 'hidden');
    if (!on) return;
    const x = X(k);
    ln.setAttribute('x1', x);
    ln.setAttribute('x2', x);
    bg.setAttribute('x', c - 75);
    tA.setAttribute('x', c);
    tB.setAttribute('x', c);
    tA.textContent = `km ${k.toFixed(1)}, ${dayAndTime(arrival(k))}`;
    tB.textContent = `${arrivalRange(k) ? arrivalRange(k) + ', ' : ''}${duration(rideHours(k))}`;
  };
  cursorDrawers.g(app.cursorKm ?? app.focusKm);
  const near = (e) => {
    const b = v.getBoundingClientRect(),
      x = e.clientX - b.left;
    let m = null;
    for (const o of show) {
      const g = Math.abs(X(o.s.km) - x);
      if (g < 16 && (!m || g < m.g)) m = { ...o, g };
    }
    return m;
  };
  const tip = (o, act) => {
    const t = $('tip'),
      { s, q } = o,
      x = X(s.km);
    t.replaceChildren(
      el('b', '', s.name),
      el('span', '', `km ${s.km.toFixed(1)}, ${arrivalText(s.km, o.own ? s.id : undefined)}`),
    );
    if (q) t.append(el('span', q.c, q.t + (placeNote(s) && '.' + placeNote(s))));
    if (act && !o.own) {
      const b = el('button', 'main', 'Add stop');
      b.onclick = () => addStop(s);
      t.append(b);
    } else if (!o.own) t.append(el('span', 'sm', 'Click to add'));
    t.style.left = Math.max(6, Math.min(W - 246, x + (x > W / 2 ? -254 : 14))) + 'px';
    t.style.top = (x > W / 2 ? Math.max(T + 8, H - 190) : T + 8) + 'px';
    t.hidden = false;
  };
  v.onmousemove = (e) => {
    const o = near(e);
    setCursor(o ? o.s.km : kmAtX(v, e));
    if (pinnedTip) return;
    if (o) tip(o, false);
    else $('tip').hidden = true;
  };
  v.onmouseleave = () => {
    setCursor(null);
    if (!pinnedTip) $('tip').hidden = true;
  };
  v.onclick = (e) => {
    const o = near(e);
    if (o) {
      pinnedTip = o;
      tip(o, true);
    } else goTo(kmAtX(v, e));
  };
}
