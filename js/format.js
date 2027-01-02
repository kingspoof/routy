/* Times, durations and amounts as text. */

export const pad2 = (n) => String(n).padStart(2, '0');
export const clock = (d) => pad2(d.getHours()) + ':' + pad2(d.getMinutes());
export const dayAndTime = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' + clock(d);
export const duration = (h) => {
  const m = Math.round(h * 60);
  return Math.floor(m / 60) + ' h ' + pad2(m % 60);
};
export const shortDate = (t) =>
  new Date(t)
    .toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    .replace(',', '');
export const amount = { c: (v) => Math.round(v) + ' g', w: (v) => (Math.round(v * 10) / 10).toFixed(1) + ' L' };
