/* What the charts have in common: margins, the part of the route they show, drawing in SVG. */
import { $ } from '../dom.js';
import { app } from '../state.js';

// left and right margin of the charts, so a km lines up
export const PAD_LEFT = 80;
export const PAD_RIGHT = 34; // left and right margin of both charts, so a km lines up
export const visibleRange = () => {
  const z = +$('zoom').value;
  if (!z || z >= app.route.km) return [0, app.route.km];
  const a = Math.max(0, Math.min(app.windowStart, app.route.km - z));
  return [a, a + z];
};
export const SVG_NS = 'http://www.w3.org/2000/svg';
export const svgPen = (v) => (t, a, x) => {
  const e = document.createElementNS(SVG_NS, t);
  for (const k in a) e.setAttribute(k, a[k]);
  if (x != null) e.textContent = x;
  v.append(e);
  return e;
};
export const axisName = (mk, t, y) =>
  mk('text', { transform: `translate(13 ${y}) rotate(-90)`, 'text-anchor': 'middle' }, t);
export const kmAtX = (v, e) => {
  const b = v.getBoundingClientRect(),
    [k0, k1] = visibleRange();
  return Math.max(
    k0,
    Math.min(k1, k0 + ((e.clientX - b.left - PAD_LEFT) / (b.width - PAD_LEFT - PAD_RIGHT)) * (k1 - k0)),
  );
};
