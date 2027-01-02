/* Picks places for suggested stops. */
import { stopFromPlace } from '../actions/add-stop.js';
import { $ } from '../dom.js';
import { findBackup } from './backup.js';
import { nextWidePart, unsearchedBetween } from './coverage.js';
import { favouriteBonus } from './favourites.js';
import { is247, openChance } from './hours.js';
import { isChain, isFood, isRefill, isReliable, searchText } from './places.js';
import { kmAtRideHours, rideHours } from './timing.js';
import { app } from '../state.js';

// how far from the route a shop may be when nothing closer turns up
export const maxShopDistance = () => Math.max(300, Math.min(5000, (+$('wide').value || 0) * 1000)); // how far from the route a shop may be when nothing closer turns up
function placeCost(s, h, want) {
  // in hours: how far off the wanted time, plus penalties
  let c = h > want ? (h - want) * 1.5 : want - h;
  c += s.off / 1200;
  if (s.kind === 'water') {
    const b = findBackup(s);
    return c + (b ? (b.by ? 0 : b.last ? 0.8 : 0.3) : 1.5);
  }
  const q = openChance(s);
  if (q.closed) return null;
  if (q.ch == null) return null; // no usable opening hours: never suggested
  c += (1 - q.ch) * 5 - (q.ch >= 0.8 ? favouriteBonus(s) : 0);
  if (s.kind === 'fuel') {
    if (
      s.sh === 0 ||
      (s.sh == null &&
        ((!isChain(s) && is247(s)) || /erdgas|autogas|biogas|wasserstoff|\b(cng|lpg)\b/.test(searchText(s))))
    )
      return null; // most likely pumps only
    c += s.sh ? 0.1 : isChain(s) ? 0.25 : 0.5;
  } else if (s.kind !== 'supermarket' && !favouriteBonus(s)) c += 0.15;
  if (!isChain(s)) c += 1.2; // big chains are more predictable; a likely open independent still beats a doubtful chain
  return c;
}

/* Walks along the route, and at each step takes the place closest to the wanted riding time since the last refill.
   need: collects parts to search, only around the times a stop is due */
export function planRefills(every, counts, pool, gap, avoid, notes, need) {
  // need: collects parts to search, only around the times a stop is due
  const end = rideHours(app.route.km);
  let last = 0,
    from = null; // from: where a stretch without any find began
  const note = (h) => {
    const a = from ?? last;
    if (h - a > every * 1.4)
      notes.push(`${gap(h - a)}, km ${Math.round(kmAtRideHours(a))} to ${Math.round(kmAtRideHours(h))}.`);
    from = null;
  };
  for (let n = 0; n < 200; n++) {
    const next = app.stops
      .filter(counts)
      .map((s) => rideHours(s.km))
      .filter((h) => h > last + 1e-6)
      .sort((a, b) => a - b)[0];
    if (next != null && next <= last + every * 1.2) {
      note(next);
      last = next;
      continue;
    }
    if (end <= last + every * 1.2) {
      note(end);
      return;
    }
    const want = last + every,
      shop = counts === isFood,
      most = shop ? maxShopDistance() : 1000,
      base = Math.min(1000, +$('off').value || 300),
      radii = [...new Set([base, 1000, 2000, 3000, most])]
        .filter((r) => r <= Math.max(base, most))
        .sort((a, b) => a - b);
    let best = null;
    // up to 1 km from the route first, also a bit earlier or later than wanted. Further away only as a last resort
    const passes = [
      [0.5, 1.35, 1000],
      [0.25, 1.6, 1000],
      [0.5, 1.35, most],
      [0.25, 2, most],
    ];
    let pass = 0;
    for (; pass < 4; pass++) {
      const [lo, hi, rim] = passes[pass];
      let from = -1;
      for (const rad of radii) {
        if (rad > Math.max(rim, base)) break;
        for (const s of pool) {
          if (s.off <= from || s.off > rad) continue;
          const h = rideHours(s.km);
          if (
            h < last + every * lo ||
            h > last + every * hi ||
            h > end - 0.25 ||
            (next != null && h > next - every * 0.25) ||
            avoid.has(s.id) ||
            app.removedPlaces.has(s.id) ||
            app.stops.some((x) => x.sid === s.id)
          )
            continue;
          let c = placeCost(s, h, want);
          if (c != null && counts === isRefill && s.kind !== 'water') c += 0.6;
          if (c != null && (!best || c < best.c)) best = { s, h, c };
        }
        from = rad;
        if (best && (best.s.kind === 'water' || isReliable(best.s))) break;
      }
      if (best) break;
    }
    if (app.unsearched) {
      const w = kmAtRideHours(want),
        far = (k) => Math.max(0, k[0][3] - w, w - k.at(-1)[3]),
        good =
          best && best.s.off <= base && (best.s.kind === 'water' || (openChance(best.s).ch >= 0.8 && isChain(best.s))),
        top = Math.min(last + every * 1.35, end - 0.25, next != null ? next - every * 0.25 : 1e9);
      if (!(good && best.h >= last + every * 0.7 && best.h <= last + every * 1.2)) {
        let m = unsearchedBetween(kmAtRideHours(last + every * 0.5), kmAtRideHours(top)).sort(
          (a, b) => far(a) - far(b),
        )[0];
        if (good && m && far(m)) m = null;
        if (!m && !best)
          m = unsearchedBetween(
            kmAtRideHours(last + every * 0.25),
            kmAtRideHours(Math.min(last + every * 2, end)),
          ).sort((a, b) => far(a) - far(b))[0];
        if (m) {
          need.add(m);
          last = want;
          from = null;
          continue;
        }
      }
    }
    if (shop && most > 1000 && pass > 1 && !(pass === 2 && isReliable(best.s))) {
      const lim = next != null ? next - every * 0.25 : end - 0.25,
        span = (lo, hi) =>
          nextWidePart(
            kmAtRideHours(last + every * lo),
            kmAtRideHours(Math.min(last + every * hi, lim)),
            most,
            kmAtRideHours(want),
          ),
        m = span(0.5, 1.35) || (pass > 2 && span(0.25, 2));
      if (m) {
        need.add(m);
        last = want;
        from = null;
        continue;
      }
    }
    if (best) {
      note(best.h);
      app.stops.push({ ...stopFromPlace(best.s), sug: true });
      last = best.h;
      continue;
    }
    const to = next != null ? Math.min(next, last + every * 2) : Math.min(end, last + every * 2);
    from ??= last;
    last = to;
    if (last >= end - 1e-6) {
      note(end);
      return;
    }
  }
}
