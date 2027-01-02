/* Reads the points of a GPX file. */

export function parseGpx(txt) {
  const d = new DOMParser().parseFromString(txt, 'text/xml');
  if (d.getElementsByTagName('parsererror').length) throw Error('This is not a readable GPX file.');
  const tag = (t) => [...d.getElementsByTagNameNS('*', t)];
  let q = tag('trkpt');
  if (!q.length) q = tag('rtept');
  const pts = q
    .map((n) => {
      const e = n.getElementsByTagNameNS('*', 'ele')[0],
        v = e ? parseFloat(e.textContent) : NaN;
      return [+n.getAttribute('lon'), +n.getAttribute('lat'), Number.isFinite(v) ? v : null];
    })
    .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (pts.length < 2) throw Error('This GPX has no track or route in it.');
  return pts;
}
