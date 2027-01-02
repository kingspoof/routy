/* Small helpers for the page: find and create elements, show a message. */

export const $ = (i) => document.getElementById(i);
export const el = (t, c, x) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (x != null) e.textContent = x;
  return e;
};
let toastTimer;
export function toast(t, undo, { label = 'Undo', keep = false } = {}) {
  const m = $('msg');
  m.replaceChildren(el('span', '', t));
  m.keep = keep;
  if (undo) {
    const b = el('button', '', label);
    b.onclick = () => {
      m.hidden = true;
      undo();
    };
    m.append(b);
  }
  m.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => {
      m.hidden = true;
      m.keep = false;
    },
    keep ? 15000 : 8000,
  );
}
