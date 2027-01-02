/* The bar under the charts: drag, arrow keys, double-click to reset. */
import { $ } from '../dom.js';
import { readSetting, writeSetting } from '../storage/local.js';

const setTopHeight = (h) => {
  const a = $('app').clientHeight || 700;
  h = h && Math.round(Math.max(240, Math.min(a - 170, h) - 124));
  if (h) $('app').style.setProperty('--top', h + 'px');
  else $('app').style.removeProperty('--top');
  writeSetting('top', h || null);
};
const topHeight = () => $('top').offsetHeight;

export function setUpResizeBar() {
  const grip = $('grip');
  grip.onpointerdown = (e) => {
    grip.setPointerCapture(e.pointerId);
    const y = e.clientY,
      h = topHeight();
    grip.onpointermove = (m) => setTopHeight(h + m.clientY - y);
    grip.onpointerup = grip.onpointercancel = () => (grip.onpointermove = null);
    e.preventDefault();
  };
  grip.ondblclick = () => setTopHeight(0);
  grip.onkeydown = (e) => {
    const d = { ArrowUp: -24, ArrowDown: 24 }[e.key];
    if (d) {
      setTopHeight(topHeight() + d);
      e.preventDefault();
    }
  };
  const saved = +readSetting('top');
  if (saved) $('app').style.setProperty('--top', saved + 'px');
}
