/* One cursor shared by charts, map and lists. */
import { $ } from '../dom.js';
import { hooks } from '../hooks.js';
import { app } from '../state.js';
import { visibleRange } from './chart.js';

export const cursorDrawers = {};
export const listRows = new Map();
export function setCursor(km) {
  app.cursorKm = km;
  if (!app.route) return;
  const k = km ?? app.focusKm;
  for (const f of Object.values(cursorDrawers)) f(k);
  const [a, b] = visibleRange(),
    tol = (b - a) / 160;
  for (const [s, li] of listRows) li.classList.toggle('on', k != null && Math.abs(s.km - k) <= tol);
}

export const trackRow = (li, s) => {
  listRows.set(s, li);
  li.onmouseenter = () => setCursor(s.km);
  li.onmouseleave = () => setCursor(null);
};
export function goTo(km, z = 12) {
  app.focusKm = km;
  $('from').value = Math.max(0, Math.floor(km));
  if (z) hooks.centreMap(km, z);
  const [a, b] = visibleRange();
  if (km < a || km > b) app.windowStart = km - (b - a) / 10;
  hooks.drawCharts();
  hooks.renderShops();
}
