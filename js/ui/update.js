/* Recalculates everything and redraws it, after any change. */
import { settings } from '../settings.js';
import { FUEL_NAMES } from '../config.js';
import { $, el } from '../dom.js';
import { amount, clock, dayAndTime, duration } from '../format.js';
import { loadCountrySettings } from './country-settings.js';
import { findNights, nights } from '../model/night.js';
import { amountAdded, emptyZones, simulateSupply, suggestCarbs, supplies } from '../model/supplies.js';
import { arrival, arrivalRange, detourKm, rideHours, updatePace } from '../model/timing.js';
import { app } from '../state.js';
import { machinePoints, map, nightLine, routeLine, shopPoints, updateTheme } from './map.js';
import { drawProfile } from './profile.js';
import { renderShops } from './shop-list.js';
import { updaters } from './stop-list.js';
import { drawStrips } from './strips.js';
import { drawTimeGraph } from './time-graph.js';

export const drawCharts = () => {
  drawProfile();
  drawTimeGraph();
  drawStrips();
};
export const showSliderValues = () => {
  for (const i of ['fast', 'slow']) $(i + 'V').textContent = $(i).value;
};
export function setHeaderHeight() {
  document.documentElement.style.setProperty('--h', document.querySelector('header').offsetHeight + 'px');
}

export function update() {
  if (!app.route) return;
  showSliderValues();
  loadCountrySettings();
  updatePace();
  suggestCarbs();
  $('anote').hidden = !app.stops.some((s) => s.sid);
  for (const x of ['c', 'w']) supplies[x] = [simulateSupply(x, 1), simulateSupply(x, 1 + settings.slower)];
  for (const f of updaters) f();
  const st = app.stops.reduce((a, s) => a + s.min / 60, 0),
    dk = app.stops.reduce((a, s) => a + detourKm(s), 0),
    dh = dk / settings.flatSpeed;
  $('name').textContent = app.route.name;
  findNights();
  const fin = arrival(app.route.km + 1e-6),
    stat = (l, v, x) => {
      const d = el('div'),
        q = el('dd', '', v);
      if (x) q.append(' ', el('small', '', x));
      d.append(el('dt', '', l), q);
      return d;
    };
  $('sum').hidden = false;
  $('sum').replaceChildren(
    stat('Distance', app.route.km.toFixed(0) + ' km', dk ? `+ ${dk.toFixed(0)} km detours` : ''),
    stat(
      'Climbing',
      app.route.up == null ? 'Unknown' : Math.round(app.route.up) + ' m',
      app.route.up == null ? 'no elevation in this GPX, so climbs are not counted' : '',
    ),
    stat('Finish', dayAndTime(fin), arrivalRange(app.route.km + 1e-6)),
    stat('Total time', duration(rideHours(app.route.km) + st + dh)),
    stat('Stopped', duration(st)),
    stat('Average while riding', (app.route.km / rideHours(app.route.km)).toFixed(1) + ' km/h'),
    ...['c', 'w'].map((x) => {
      const h = rideHours(app.route.km) + st + dh,
        z = emptyZones(supplies[x][0])[0],
        have = settings.carbsAtStart + app.stops.reduce((a, s) => a + amountAdded(s, 'c'), 0);
      return stat(
        FUEL_NAMES[x] + ' needed',
        amount[x](h * (x === 'c' ? settings.carbsPerHour : settings.waterPerHour)),
        [x === 'c' ? amount.c(have) + ' planned' : '', z ? `empty from km ${z[0].toFixed(0)}` : '']
          .filter(Boolean)
          .join(', '),
      );
    }),
    ...(nights.length
      ? [
          stat(
            'Riding in the dark',
            nights.map(([a, b]) => `km ${Math.round(a)}–${Math.round(b)}`).join(', '),
            nights.length === 1 ? `${clock(arrival(nights[0][0]))}–${clock(arrival(nights[0][1]))}` : '',
          ),
        ]
      : []),
  );
  setHeaderHeight();
  if (map?.getSource('s')) {
    map.getSource('r').setData(routeLine());
    map.getSource('n').setData(nightLine());
    map.getSource('s').setData(shopPoints());
    map.getSource('m').setData(machinePoints());
    updateTheme();
  }
  drawCharts();
  renderShops();
}
