/* Sets up what the browser normally provides, and makes small routes and places. */
import { createRequire } from 'node:module';
import { DOMParser } from '@xmldom/xmldom';
import { app } from '../js/state.js';
import { settings } from '../js/settings.js';
import { buildRoute } from '../js/model/route.js';
import { updatePace } from '../js/model/timing.js';

process.env.TZ = 'Europe/Zurich';
const require = createRequire(import.meta.url);
globalThis.opening_hours = require('opening_hours');
globalThis.SunCalc = require('suncalc');
globalThis.DOMParser = DOMParser;

const defaults = { ...settings };
const KM = 1 / 111.195; // degrees of latitude

/* A point x km east and y km north of a fixed place. */
export const point = (x, y, ele = null) => [8 + (x * KM) / Math.cos((47 * Math.PI) / 180), 47 + y * KM, ele];

/* Starts from nothing: a route through these points, Monday 5 July 2027 at 09:00, and the usual settings. */
export function ride(points, changes = {}) {
  Object.assign(settings, defaults, { start: '2027-07-05T09:00' }, changes);
  Object.assign(app, { stops: [], shops: [], unsearched: null, wideSearched: [], nextId: 1 });
  app.removedPlaces.clear();
  app.route = buildRoute('Test', points);
  updatePace();
}

/* Straight north on flat ground, one point per km. */
export const north = (km) => Array.from({ length: km + 1 }, (_, y) => point(0, y, 400));

let n = 0;
export const shop = (km, more = {}) => {
  const [lon, lat] = point(0.05, km);
  return {
    id: 'n' + ++n,
    kind: 'supermarket',
    name: 'REWE',
    br: '',
    wd: true,
    oh: 'Mo-Su 06:00-23:00',
    addr: '',
    lat,
    lon,
    km,
    off: 50,
    side: 'right',
    ...more,
  };
};
export const fountain = (km, more = {}) =>
  shop(km, { kind: 'water', name: 'Drinking water', oh: '', wd: false, ...more });
