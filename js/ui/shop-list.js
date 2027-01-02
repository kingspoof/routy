/* The list of shops along the route. */
import { addStop } from '../actions/add-stop.js';
import { KINDS } from '../config.js';
import { $, el } from '../dom.js';
import { clock } from '../format.js';
import { unsearchedBetween, unsearchedText } from '../model/coverage.js';
import { openChance } from '../model/hours.js';
import { isIgnored, offRouteText, placeNote, visibleShops } from '../model/places.js';
import { arrival, arrivalText } from '../model/timing.js';
import { app } from '../state.js';
import { listRows, trackRow } from './cursor.js';
import { map, showPopup } from './map.js';

export function renderShops() {
  const ig = app.shops.filter(isIgnored).length;
  $('ign').textContent = ig ? `${ig} petrol stations open 24/7 without a listed shop are ignored (see Settings).` : '';
  $('filters').hidden = !app.shops.length;
  const ul = $('shops');
  ul.replaceChildren();
  for (const s of listRows.keys()) if (s.kind && !app.stops.includes(s)) listRows.delete(s);
  if (!app.shops.length) return;
  const from = +$('from').value || 0,
    only = $('openonly').checked,
    have = new Set(app.stops.map((s) => s.sid));
  let n = 0,
    more = false;
  for (const s of visibleShops()) {
    if (s.km < from) continue;
    const h = openChance(s);
    if (only && h.closed) continue;
    if (n === 40) {
      more = true;
      break;
    }
    n++;
    const li = el('li', 'shop'),
      m = el('div', 'm'),
      dt = el('span', 'd');
    dt.style.background = KINDS[s.kind][1];
    m.append(dt, el('b', '', s.name), el('span', 'sm', ` ${KINDS[s.kind][0]}, ${offRouteText(s)}`));
    m.title = 'Show on the map';
    m.onclick = () => {
      map?.jumpTo({ center: [s.lon, s.lat], zoom: 14 });
      if (map) showPopup(s);
    };
    const st = el('div', 'st');
    st.append(
      el('span', h.c, h.t.replace(/^Roughly (\d+%) chance it is open: /, '$1 open, ')),
      el('span', 'sm', placeNote(s)),
    );
    const e = el('span', '', clock(arrival(s.km, 0, 0, s)));
    e.title = arrivalText(s.km, 0, s);
    const b = el('button', '', have.has(s.id) ? 'Added' : 'Add');
    b.disabled = have.has(s.id);
    b.setAttribute('aria-label', 'Add ' + s.name);
    b.onclick = () => addStop(s);
    li.append(el('b', '', s.km.toFixed(1)), m, e, st, b);
    trackRow(li, s);
    ul.append(li);
  }
  if (app.loading && unsearchedBetween(from, from + 25).length)
    ul.prepend(el('li', 'sm warn', `Not searched yet: km ${unsearchedText()}. Still loading.`));
  if (!n) ul.append(el('li', 'sm', 'Nothing matches from this km. Widen the distance or show closed shops.'));
  if (more) ul.append(el('li', 'sm', 'Showing the next 40. Raise “From km” to see further along.'));
}
