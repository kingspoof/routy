/* What to do when a fountain is off. */
import { $ } from '../dom.js';
import { unsearchedBetween } from './coverage.js';
import { distanceKm } from './geometry.js';
import { openChance } from './hours.js';
import { isNightAt } from './night.js';
import { isIgnored, offRouteText } from './places.js';
import { app } from '../state.js';

const isLikelyOpen = (s) => {
  if (s.kind === 'water' || s.sh === 0 || isIgnored(s) || !app.kinds.has(s.kind)) return false;
  const q = openChance(s);
  return q.ch >= 0.8;
};
/* A fountain can be turned off. Its backup is a likely open shop within 500 m, or else the next fountain or open shop up to 10 km on,
   or as a last resort a cemetery, which often has a tap.
   Taps under 300 m apart may share one supply, so they don't count as each other's backup. */
export function findBackup(w) {
  const o = Math.min(1000, +$('off').value || 300),
    me = w.sid || w.id,
    around = app.shops.filter((s) => s.id !== me && s.off <= Math.max(o, 500) && s.km > w.km - 1 && s.km <= w.km + 10),
    near = around.filter((s) => s.off <= o),
    d = (s) => distanceKm([w.lon, w.lat], [s.lon, s.lat]);
  const by = near.filter((s) => d(s) <= 0.5 && isLikelyOpen(s)).sort((a, b) => d(a) - d(b))[0];
  if (by)
    return { s: by, by: true, t: `${by.name}, ${Math.max(10, Math.round(d(by) * 100) * 10)} m away, likely open` };
  const on = near.find((s) => s.km > w.km && d(s) >= 0.3 && (s.kind === 'water' || isLikelyOpen(s)));
  if (on) return { s: on, t: `${on.name}, km ${on.km.toFixed(1)}, ${offRouteText(on)}` };
  for (const g of around.filter((s) => s.kind === 'grave').sort((a, b) => (d(a) > 0.5) - (d(b) > 0.5) || a.km - b.km)) {
    if (g.km < w.km && d(g) > 0.5) continue;
    const taps = app.shops.filter(
      (s) => s.kind === 'tap' && Math.abs(s.km - g.km) < 1 && distanceKm([g.lon, g.lat], [s.lon, s.lat]) <= 0.15,
    );
    if (taps.length && taps.every((s) => s.nd)) continue; // tap marked as not drinkable
    return {
      s: g,
      last: true,
      t: `${g.name === 'Cemetery' ? '' : 'cemetery '}${g.name === 'Cemetery' ? 'cemetery' : g.name}, km ${g.km.toFixed(1)}, ${offRouteText(g)}, ${taps.length ? 'tap on the map, check that it is drinkable' : 'tap not confirmed'}${isNightAt(g.km) ? ', gate may be locked at night' : ''}`,
    };
  }
  return null;
}

export const backupText = (w) => {
  const b = findBackup(w);
  return b
    ? `Backup if it is off: ${b.t}.`
    : unsearchedBetween(w.km, w.km + 10).length
      ? 'Backup not known, the next 10 km are not searched yet.'
      : 'No backup within 10 km if it is off. Fill up before.';
};
