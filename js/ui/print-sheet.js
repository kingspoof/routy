/* The printed list. */
import { settings } from '../settings.js';
import { $, el } from '../dom.js';
import { amount, dayAndTime } from '../format.js';
import { backupText } from '../model/backup.js';
import { openChance } from '../model/hours.js';
import { offRouteText, placeNote } from '../model/places.js';
import { amountAdded, fillsBottles } from '../model/supplies.js';
import { arrival, arrivalRange, arrivalText, detourKm, detourText, rideHours, startTime } from '../model/timing.js';
import { app } from '../state.js';

export function fillPrintSheet() {
  const o = $('sheet');
  o.replaceChildren(
    el('h1', '', app.route.name + ($('vers').querySelectorAll('.chip').length > 1 ? ', ' + app.version.name : '')),
    el(
      'p',
      '',
      `${app.route.km.toFixed(0)} km, ${(app.route.km / rideHours(app.route.km)).toFixed(1)} km/h riding average. Start ${dayAndTime(startTime())}, finish ${arrivalText(app.route.km + 1e-6)}. Pack ${amount.c(settings.carbsAtStart)} of carbs and ${amount.w(settings.bottles)} of water. Per hour: eat ${amount.c(settings.carbsPerHour)}, drink ${+settings.waterPerHour.toFixed(2)} L.`,
    ),
  );
  const t = el('table'),
    h = el('thead'),
    hr = el('tr');
  for (const x of ['km', 'Arrive', 'Go to', 'Buy']) hr.append(el('th', '', x));
  h.append(hr);
  const b = el('tbody');
  for (const s of app.stops) {
    const w = arrival(s.km, s.id),
      r = el('tr'),
      g = el('td'),
      q = s.sid ? openChance(s, s.id) : null;
    const ar = el('td', 't');
    ar.append(el('div', 'p', dayAndTime(w)), el('div', '', arrivalRange(s.km, s.id)));
    g.append(
      el('b', 'n', s.name),
      el('div', '', [offRouteText(s), s.addr].filter(Boolean).join(', ')),
      el(
        'div',
        '',
        [q && q.t + (placeNote(s) && '.' + placeNote(s).replace(/\.$/, '')), s.min + ' min'].filter(Boolean).join(', '),
      ),
    );
    if (detourKm(s)) g.append(el('div', '', detourText(s)));
    if (s.sid && s.kind === 'water') g.append(el('div', '', backupText(s)));
    r.append(
      el('td', 'k', Math.round(s.km)),
      ar,
      g,
      el(
        'td',
        'b',
        [
          s.buy.trim(),
          amountAdded(s, 'c') ? `${amount.c(amountAdded(s, 'c'))} carbs` : '',
          s.water ? `${+s.water.toFixed(2)} L water` : s.kind !== 'water' && fillsBottles(s) ? 'Fill bottles' : '',
        ]
          .filter(Boolean)
          .join('\n'),
      ),
    );
    b.append(r);
  }
  t.append(h, b);
  o.append(t);
}
