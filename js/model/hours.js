/* Opening hours, and the chance that a place is open when you pass. */
import { settings } from '../settings.js';
import { clock, dayAndTime } from '../format.js';
import { arrival } from './timing.js';

export const parsedHours = new Map();
function hoursAt(s, when) {
  // {c: class, t: text, closed, unknown}
  if (s.kind === 'water') return { c: 'sm', t: 'Tap or fountain, may be off' };
  if (!s.oh) return { c: 'warn', t: 'Hours unknown', unknown: true };
  try {
    const k = settings.country + s.oh;
    let o = parsedHours.get(k);
    if (!o) {
      o = new opening_hours(s.oh, { lat: s.lat, lon: s.lon, address: { country_code: settings.country, state: '' } });
      parsedHours.set(k, o);
    }
    const lim = new Date(+when + 3 * 864e5),
      iv = o.getOpenIntervals(when, lim),
      now = o.getState(when),
      x = now ? iv[0]?.[1] : iv[0]?.[0],
      nx = x && x < lim ? x : null; // bounded: getNextChange can run for a minute on 24 h shops
    if (o.getUnknown(when)) return { c: 'warn', t: 'Hours uncertain: ' + s.oh, unknown: true };
    if (!now) return { c: 'bad', t: 'Closed on arrival' + (nx ? ', opens ' + dayAndTime(nx) : ''), closed: true };
    const left = nx ? (nx - when) / 6e4 : 1e9;
    return left < 60
      ? { c: 'warn', t: 'Tight: closes ' + clock(nx) }
      : { c: 'good', t: nx && left < 1440 ? 'Open until ' + clock(nx) : 'Open' };
  } catch (e) {
    return { c: 'warn', t: 'Check hours: ' + s.oh, unknown: true };
  }
}

export function openChance(s, id) {
  // rough chance the shop is open when you pass: triangle between earliest and latest, peak at planned
  const e = arrival(s.km, id, 0, s),
    q = hoursAt(s, e);
  if (s.kind === 'water' || q.unknown) return q;
  const a = arrival(s.km, id, -1, s),
    b = arrival(s.km, id, 1, s);
  if (b - a < 6e4) return { ...q, ch: q.closed ? 0 : 1 };
  const F = (x) =>
      x <= a ? 0 : x >= b ? 1 : x <= e ? (x - a) ** 2 / ((b - a) * (e - a)) : 1 - (b - x) ** 2 / ((b - a) * (b - e)),
    iv = parsedHours
      .get(settings.country + s.oh)
      .getOpenIntervals(a, b)
      .filter((i) => !i[2]);
  const ch = iv.reduce((t, i) => t + F(i[1]) - F(i[0]), 0);
  if (ch > 0.995) return { c: 'good', ch: 1, t: q.t.replace('Tight: closes', 'Open until') };
  if (ch < 0.005) return { c: 'bad', ch: 0, closed: true, t: q.t.replace('Closed on arrival', 'Closed when you pass') };
  const bits = [];
  if (iv[0][0] > a) bits.push('opens ' + clock(iv[0][0]));
  for (let i = 1; i < iv.length; i++) bits.push(`closed ${clock(iv[i - 1][1])}–${clock(iv[i][0])}`);
  if (iv.at(-1)[1] < b) bits.push('closes ' + clock(iv.at(-1)[1]));
  return {
    c: ch < 0.5 ? 'bad' : 'warn',
    ch,
    closed: ch < 0.5,
    t: `Roughly ${Math.min(99, Math.max(1, Math.round(ch * 100)))}% chance it is open: ${bits.join(', ')}`,
  };
}

const allDayCache = new Map();
/* Petrol stations open day and night are often pumps without a shop, so they can be ignored per country */
export function is247(s) {
  if (!s.oh || s.kind === 'water') return false;
  if (/^\s*24\/7\s*$/.test(s.oh)) return true;
  if (!allDayCache.has(s.oh)) {
    let v = false;
    if (/24:00|00:00/.test(s.oh))
      try {
        const a = new Date(2027, 1, 1),
          b = new Date(2027, 1, 8);
        v =
          new opening_hours(s.oh, { lat: s.lat, lon: s.lon, address: { country_code: settings.country, state: '' } })
            .getOpenIntervals(a, b)
            .filter((i) => !i[2])
            .reduce((t, i) => t + (i[1] - i[0]), 0) >=
          b - a - 36e5;
      } catch (e) {}
    allDayCache.set(s.oh, v);
  }
  return allDayCache.get(s.oh);
}
