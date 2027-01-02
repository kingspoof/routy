/* Night: the sun is below the horizon where you are at your planned time. */
import { positionAt } from './route.js';
import { arrival } from './timing.js';
import { app } from '../state.js';

export let nights = [];
function isSunDown(km) {
  const p = positionAt(km);
  return globalThis.SunCalc
    ? SunCalc.getPosition(arrival(km), p[1], p[0]).altitude < -0.0145
    : ((h) => h >= 21 || h < 6)(arrival(km).getHours());
}

export function findNights() {
  nights = [];
  let a = null;
  const n = Math.max(200, Math.ceil(app.route.km));
  for (let i = 0; i <= n; i++) {
    const k = (app.route.km * i) / n,
      d = isSunDown(k);
    if (d && a == null) a = k;
    if (a != null && (!d || i === n)) {
      nights.push([a, k]);
      a = null;
    }
  }
}

export const isNightAt = (km) => nights.some(([a, b]) => km >= a && km <= b);
