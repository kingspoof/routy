/* What you carry: carbs and water along the route, suggested amounts and shortages. */
import { settings } from '../settings.js';
import { amount } from '../format.js';
import { unsearchedBetween } from './coverage.js';
import { isChain, isClosed, isIgnored, isReliable, sellsFood } from './places.js';
import { detourHours, kmAtRideHours, rideHours } from './timing.js';
import { app } from '../state.js';

export const fillsBottles = (s) => s.water == null && !!s.sid && !(s.kind !== 'water' && isClosed(s)); // shops and fountains fill the bottles unless an amount is typed or they are closed
/* Suggested carbs, for stops without a typed amount. Backwards: what you must hold at each stop to reach the next shop you can rely on.
   Forwards: buy what is missing, for the slower end, but never more than you can carry when you arrive as planned with more left (p). */
export let suggestedCarbs = new Map();
export const amountAdded = (s, x) => (x === 'c' ? (s.carb ?? suggestedCarbs.get(s.id) ?? 0) : (s.water ?? 0));
export function suggestCarbs() {
  suggestedCarbs = new Map();
  const g = settings.carbsPerHour,
    max = settings.carbsMax,
    f = g * (1 + settings.slower),
    hold = [];
  let next = 0,
    b = app.route.km;
  for (let i = app.stops.length - 1; i >= 0; i--) {
    const s = app.stops[i];
    hold[i] = Math.min(max, f * (rideHours(b) - rideHours(s.km)) + g * (s.min / 60 + detourHours(s)) + next);
    next = s.carb != null ? Math.max(0, hold[i] - s.carb) : s.sid && isReliable(s) ? 0 : hold[i];
    b = s.km;
  }
  let l = settings.carbsAtStart,
    p = l,
    a = 0;
  app.stops.forEach((s, i) => {
    const h = rideHours(s.km) - rideHours(a);
    l = Math.max(0, l - f * h);
    p = Math.max(0, p - g * h);
    a = s.km;
    let n = s.carb;
    if (n == null) {
      n =
        s.sid && sellsFood(s)
          ? Math.max(0, Math.min(Math.ceil((hold[i] - l - 1e-6) / 10) * 10, Math.floor((max - p) / 10) * 10))
          : 0;
      if (n) suggestedCarbs.set(s.id, n);
    }
    l = Math.max(0, l + n - g * (s.min / 60 + detourHours(s)));
    p = Math.max(0, p + n - g * (s.min / 60 + detourHours(s)));
  });
}

/* Carbs (c, in g) and water (w, in L) go down with time, stops included, and up at each stop.
   supplies[x][0] is as planned, supplies[x][1] is at the slower end. Each leg: level when leaving a, run-out km z, amount short on reaching b */
export let supplies = { c: [], w: [] };
export function simulateSupply(x, f) {
  const rate = (x === 'c' ? settings.carbsPerHour : settings.waterPerHour) * f,
    still = x === 'c' ? settings.carbsPerHour : settings.waterPerHour,
    cap = x === 'c' ? Infinity : settings.bottles,
    legs = [],
    arr = new Map();
  let a = 0,
    l = x === 'c' ? settings.carbsAtStart : cap,
    debt = 0;
  for (const s of [...app.stops, null]) {
    const b = s ? s.km : app.route.km,
      left = l - rate * (rideHours(b) - rideHours(a)),
      empty = left < -1e-6 || debt > 0;
    legs.push({
      a,
      b,
      l,
      rate,
      id: s ? s.id : 0,
      z: empty ? (l > 0 ? kmAtRideHours(rideHours(a) + l / rate) : a) : null,
      short: empty ? debt - left : 0,
    });
    const at = Math.max(0, left);
    arr.set(s ? s.id : 0, at);
    if (!s) break;
    const n = x === 'w' && fillsBottles(s) ? cap : at + amountAdded(s, x) - still * (s.min / 60 + detourHours(s));
    a = b;
    l = Math.min(cap, Math.max(0, n));
    debt = Math.max(0, -n);
  }
  return { legs, arr };
}

export const emptyZones = (o) => {
  const z = [];
  for (const g of o.legs)
    if (g.z != null && g.b > g.z) {
      if (z.length && g.z <= z.at(-1)[1] + 1e-6) z.at(-1)[1] = g.b;
      else z.push([g.z, g.b]);
    }
  return z;
};
export const supplyAt = (o, k) => {
  const g = o.legs.find((g) => k <= g.b) || o.legs.at(-1);
  return Math.max(0, g.l - g.rate * (rideHours(k) - rideHours(g.a)));
};
function extraStop(x, g) {
  // a place before the run-out km where one more stop would help: late in the leg, close to the route, chains first
  if (!app.shops.length) return {};
  const o = settings.within,
    have = new Set(app.stops.map((s) => s.sid)),
    cost = (s) => s.off / 1200 + (s.kind === 'water' || isChain(s) ? 0 : 0.5) - (s.km - g.a) / (g.z - g.a);
  const s = app.shops
    .filter(
      (s) =>
        s.km > g.a + (g.z - g.a) * 0.1 &&
        s.km <= g.z &&
        s.off <= o &&
        !have.has(s.id) &&
        !isIgnored(s) &&
        (s.kind === 'water' ? x === 'w' : isReliable(s)),
    )
    .sort((a, b) => cost(a) - cost(b))[0];
  return s
    ? { s }
    : {
        none: unsearchedBetween(g.a, g.z).length
          ? 'That stretch is not fully searched yet. '
          : `No ${x === 'c' ? 'shop to rely on' : 'fountain or shop to rely on'} found in between. `,
      };
}

export function shortages(id) {
  // warnings for the leg that ends at this stop
  const out = [];
  for (const x of ['c', 'w'])
    for (const j of [0, 1]) {
      const g = supplies[x][j].legs.find((g) => g.id === id);
      if (!g || g.z == null || g.short < (x === 'c' ? 1 : 0.05)) continue;
      const n = x === 'c' ? 'carbs' : 'water',
        how =
          g.z - g.a < 0.05
            ? `no ${n} on this leg`
            : `${n} run${x === 'c' ? '' : 's'} out at km ${g.z.toFixed(0)}, ${Math.max(1, Math.round(g.b - g.z))} km before ${id ? 'this stop' : 'the finish'}`,
        t = (j ? 'If slower, ' : '') + how;
      out.push({
        c: j ? 'warn' : 'bad',
        t: `${t[0].toUpperCase() + t.slice(1)} (${amount[x](g.short)} short${!j && settings.slower > 0 ? `, ${amount[x](supplies[x][1].legs.find((q) => q.id === id).short)} if slower` : ''}). `,
        ...(g.l > 0 ? extraStop(x, g) : {}),
      });
      break;
    }
  return out;
}
