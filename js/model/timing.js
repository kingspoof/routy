/* How long you ride and when you arrive. Everything follows from the speed fields and the stops. */
import { $ } from '../dom.js';
import { clock, dayAndTime } from '../format.js';
import { CELL_KM } from './route.js';
import { app } from '../state.js';

function climbSpeed(g, W, kg) {
  // km/h where power balances gravity, rolling (0.005) and air (CdA 0.36), 3% drivetrain loss
  let lo = 0,
    hi = 30;
  for (let i = 0; i < 30; i++) {
    const v = (lo + hi) / 2;
    kg * 9.81 * (g + 0.005) * v + 0.5 * 1.2 * 0.36 * v ** 3 > W * 0.97 ? (hi = v) : (lo = v);
  }
  return lo * 3.6;
}

let hoursAtCell = null; // riding hours at each 100 m
export function updatePace() {
  const f = flatSpeed(),
    D = Math.max(f, +$('down').value || f),
    W = Math.max(50, +$('watt').value || 180),
    kg = Math.max(40, +$('kg').value || 90),
    memo = new Map();
  let h = 0;
  hoursAtCell = [0];
  app.route.grade.forEach((g, i) => {
    let v = f;
    if (g > 0.001) {
      const k = Math.round(g * 1000);
      if (!memo.has(k)) memo.set(k, Math.min(f, Math.max(3, climbSpeed(k / 1000, W, kg))));
      v = memo.get(k);
    } else v = f + (D - f) * Math.min(1, Math.max(0, -g) / 0.04);
    h += (Math.min(app.route.km, (i + 1) * CELL_KM) - i * CELL_KM) / v;
    hoursAtCell.push(h);
  });
}

export const rideHours = (km) => {
  const i = Math.min(hoursAtCell.length - 2, Math.floor(km / CELL_KM)),
    a = i * CELL_KM,
    b = Math.min(app.route.km, a + CELL_KM),
    t = b > a ? Math.min(1, Math.max(0, (km - a) / (b - a))) : 1;
  return hoursAtCell[i] + t * (hoursAtCell[i + 1] - hoursAtCell[i]);
};
export const kmAtRideHours = (h) => {
  let a = 0,
    b = app.route.km;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    rideHours(m) < h ? (a = m) : (b = m);
  }
  return a;
};
export const flatSpeed = () => Math.max(1, +$('speed').value || 26);
export const startTime = () => {
  const d = new Date($('start').value);
  return isNaN(d) ? new Date() : d;
};
const fasterBy = () => +$('fast').value / 100;
export const slowerBy = () => +$('slow').value / 100;
/* A place more than 300 m off the route costs a detour there and back: straight-line distance plus 30%, at your flat speed.
   You reach it after half of that. */
export const detourKm = (s) => (s.kind && s.off > 300 ? s.off * 0.0026 : 0);
export const detourHours = (s) => detourKm(s) / flatSpeed();
export const detourText = (s) =>
  detourKm(s)
    ? `${s.off > 1000 ? 'Emergency detour' : 'Detour'}: about ${detourKm(s).toFixed(1)} km extra, ${Math.round(detourHours(s) * 60)} min there and back.`
    : '';
// k: -1 earliest, 0 planned, 1 latest. s: the place itself, when it is not one of your stops yet
export const arrival = (km, id, k = 0, s) => {
  const f = k < 0 ? 1 - fasterBy() : k > 0 ? 1 + slowerBy() : 1,
    me = s || (id ? app.stops.find((x) => x.id === id) : null);
  let h = rideHours(Math.min(km, app.route.km)) + (me ? detourHours(me) / 2 : 0),
    m = 0;
  for (const x of app.stops)
    if (x.id !== id && (x.km < km || (x.km === km && id && x.id < id))) {
      h += detourHours(x);
      m += x.min;
    }
  return new Date(startTime().getTime() + h * f * 36e5 + m * 6e4);
};
// "Sat 19:40 (18:55–20:25)", or one time when both sliders are at 0
export const arrivalRange = (km, id, s) => {
  const a = arrival(km, id, -1, s),
    b = arrival(km, id, 1, s);
  return b - a < 6e4 ? '' : clock(a) + '–' + clock(b);
};
export const arrivalText = (km, id, s) => {
  const q = arrivalRange(km, id, s);
  return dayAndTime(arrival(km, id, 0, s)) + (q ? ` (${q})` : '');
};
