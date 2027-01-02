/* The "Suggest stops" button. */
import { findShops } from './find-shops.js';
import { $, el, toast } from '../dom.js';
import { duration } from '../format.js';
import { hooks } from '../hooks.js';
import { findBackup } from '../model/backup.js';
import { routeParts, unsearchedBetween } from '../model/coverage.js';
import { openChance } from '../model/hours.js';
import { isFood, isIgnored, isRefill } from '../model/places.js';
import { maxShopDistance, planRefills } from '../model/refills.js';
import { app } from '../state.js';
import { save } from '../storage/save.js';

let stopsBefore = null;
/* Plans with what is loaded, then loads only the parts it still needs and plans again.
   Your own and edited stops stay; only untouched suggestions are replaced. */
export function suggestStops(more) {
  // more: a second round after loading, not a click
  if (!more && !app.shops.length && !app.unsearched) {
    app.unsearched = routeParts();
    app.wideSearched = [];
  } // not again by itself: a route can have no places at all
  if (!more) stopsBefore = app.stops.map((s) => ({ ...s }));
  const need = new Set();
  const off = Math.min(1000, +$('off').value || 300),
    far = maxShopDistance(),
    near = app.shops.filter((s) => s.off <= Math.max(1000, far) && !isIgnored(s)),
    food = near.filter((s) => s.kind !== 'water' && app.kinds.has(s.kind)),
    water = near.filter((s) => s.kind === 'water' && s.off <= 1000);
  const sh = Math.max(1, +$('shopH').value || 3),
    wh = Math.max(0.5, +$('waterH').value || 1.5),
    avoid = new Set();
  let notes = [];
  app.stops = app.stops.filter((s) => !s.sug);
  for (let i = 0; i < 4; i++) {
    notes = [];
    planRefills(
      sh,
      isFood,
      food,
      (h) => duration(h) + ` without a shop that looks open, up to ${Math.max(off, far) / 1000} km from the route`,
      avoid,
      notes,
      need,
    );
    if (need.size) break;
    const n2 = [];
    planRefills(
      wh,
      isRefill,
      [...water, ...food.filter((s) => s.off <= 1000)],
      (h) => duration(h) + ' without water',
      avoid,
      n2,
      need,
    );
    notes.push(...n2);
    if (need.size) break;
    const shut = app.stops.filter((s) => s.sug && s.kind !== 'water' && openChance(s, s.id).closed); // the extra stops shift arrival times
    if (!shut.length) break;
    for (const s of shut) avoid.add(s.sid);
    app.stops = app.stops.filter((s) => !shut.includes(s) && !(s.sug && i < 3));
  }
  const n = app.stops.filter((s) => s.sug);
  if (!need.size)
    for (const s of n)
      if (s.kind === 'water' && !findBackup(s)) for (const k of unsearchedBetween(s.km, s.km + 10)) need.add(k);
  const load = need.size && !app.loading;
  if (need.size) app.suggestAgain = true;
  app.focusKm = null;
  hooks.renderStops();
  save();
  $('sstat').replaceChildren(
    ...[
      `${n.filter(isFood).length} shops and ${n.filter((s) => s.kind === 'water').length} fountains suggested. Remove or edit any of them.`,
      ...(need.size ? [] : notes),
      ...((k) => (k ? [`${k} of the fountains ${k > 1 ? 'have' : 'has'} no backup within 10 km.`] : []))(
        n.filter((s) => s.kind === 'water' && !findBackup(s) && !unsearchedBetween(s.km, s.km + 10).length).length,
      ),
      ...(need.size
        ? ['Still loading shops where the next stops are due. The suggestions update by themselves.']
        : app.unsearched
          ? ['Only the stretches where a stop is due were searched. “Load the rest” shows every shop.']
          : []),
    ].map((t) => el('li', '', t)),
  );
  if (load) findShops([...need]);
  else if (!need.size)
    toast('Stops suggested.', () => {
      app.stops = stopsBefore || [];
      $('sstat').replaceChildren();
      hooks.renderStops();
      save();
    });
}
