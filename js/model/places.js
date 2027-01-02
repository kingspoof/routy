/* What kind of place something is, and whether you can rely on it. */
import { settings } from '../settings.js';
import { CHAIN, KINDS, PETROL_BRANDS } from '../config.js';
import { is247, openChance } from './hours.js';
import { passesOnRoute } from './route.js';
import { app } from '../state.js';

export function kindOf(t) {
  if (t.amenity === 'drinking_water') return 'water';
  if (t.amenity === 'fuel') return 'fuel';
  if (t.amenity === 'vending_machine') return 'machine';
  if (t.landuse === 'cemetery' || t.amenity === 'grave_yard') return 'grave';
  if (t.man_made === 'water_tap') return 'tap';
  return t.shop === 'kiosk' ? 'convenience' : t.shop;
}

export const plainText = (t) =>
  (t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
export const searchText = (s) => ` ${plainText(s.name)} ${plainText(s.br)} `;
export const isPetrolShop = (s) =>
  (s.kind === 'fuel' && s.sh !== 0 && isChain(s)) ||
  (s.kind === 'convenience' && new RegExp(` (${PETROL_BRANDS}) `).test(searchText(s)));
export const isChain = (s) =>
  !!s.wd || CHAIN.test(searchText(s)) || (s.kind === 'fuel' && / (star|jet|hem|total|bp) /.test(searchText(s)));
const isIndependent = (s) =>
  s.sid || s.id ? s.kind !== 'water' && s.kind !== 'machine' && s.wd === false && !isChain(s) : false;
const pumpNote = (s) =>
  s.kind !== 'fuel'
    ? ''
    : s.sh
      ? is247(s)
        ? ' 24/7 may only mean the pumps, check the shop hours.'
        : ''
      : s.sh === 0
        ? ' No shop, pumps only.'
        : ' Check that it has a shop.';
export const placeNote = (s) => pumpNote(s) + (isIndependent(s) ? ' Independent shop.' : '');
export const offRouteText = (s) =>
  s.off == null
    ? ''
    : s.off < 30
      ? 'on the route'
      : (s.off < 995 ? Math.round(s.off / 10) * 10 + ' m ' : (s.off / 1000).toFixed(1) + ' km ') + s.side;
export const stopClass = (s) => (s.kind === 'water' ? 'water' : s.sid ? '' : 'brk');
export const isIgnored = (s) => s.kind === 'fuel' && s.sh !== 1 && settings.ignore247 && is247(s); // a listed shop keeps it in
export const visibleShops = () => {
  return app.shops.filter((s) => app.kinds.has(s.kind) && s.off <= settings.within && !isIgnored(s));
};
/* Drinks machines within 1 km, whatever distance is set for shops: they are for emergencies */
export const visibleMachines = () =>
  app.machines ? app.shops.filter((s) => s.kind === 'machine' && s.off <= 1000) : [];
export function machinePayment(t) {
  const has = (k) => ['yes', 'only'].includes(t['payment:' + k]);
  if (['cards', 'credit_cards', 'debit_cards', 'girocard', 'contactless'].some(has)) return 'Takes cards.';
  return has('cash') || has('coins') ? 'Cash only, as far as known.' : 'Payment unknown, have coins ready.';
}
/* A place the route passes more than once is listed once per pass. The closest pass keeps the plain id,
   the others get the km added, such as "n123@180". */
export const atEachPass = (place, max) =>
  passesOnRoute(place.lon, place.lat, max).map((pass, i) => ({
    ...place,
    ...pass,
    id: i ? `${place.id}@${Math.round(pass.km)}` : place.id,
  }));
const isRepeat = (s) => String(s.id).includes('@');
/* Places from a plan saved before repeats were listed, or from a route that has changed since (max set). */
export function addPasses(places, max) {
  const known = new Set(places.map((s) => s.id));
  return places
    .flatMap((s) => {
      if (max) return isRepeat(s) ? [] : atEachPass(s, max);
      return isRepeat(s) ? [s] : [s, ...atEachPass(s, Math.max(1000, s.off)).filter((q) => !known.has(q.id))];
    })
    .sort((a, b) => a.km - b.km);
}
export const countListed = (a) => a.filter((s) => KINDS[s.kind] && !isRepeat(s)).length;
export const isRefill = (s) => !!(s.sid || s.buy.trim() || s.carb || s.water);
export const isFood = (s) => isRefill(s) && s.kind !== 'water';
export const isClosed = (s) => s.sh === 0 || (s.kind !== 'water' && !!openChance(s, s.sid ? s.id : undefined).closed);
export const sellsFood = (s) => s.kind !== 'water' && KINDS[s.kind] && !isClosed(s);
export const isReliable = (s) =>
  sellsFood(s) &&
  openChance(s, s.sid ? s.id : undefined).ch >= 0.8 &&
  (s.kind !== 'fuel' || s.sh === 1 || (isChain(s) && !is247(s))); // a shop to rely on

export const stopFromPlace = (s) => ({
  id: app.nextId++,
  sid: s.id,
  kind: s.kind,
  sh: s.sh,
  br: s.br,
  wd: s.wd,
  name: s.name,
  oh: s.oh,
  addr: s.addr,
  lat: s.lat,
  lon: s.lon,
  km: s.km,
  off: s.off,
  side: s.side,
  min: s.kind === 'water' ? 5 : 15,
  buy: '',
});
