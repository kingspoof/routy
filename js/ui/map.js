/* The map: route, shops, popup, and dark style at night. */
import { addStop } from '../actions/add-stop.js';
import { KINDS, MACHINE_COLOURS } from '../config.js';
import { $, el } from '../dom.js';
import { RAD } from '../model/geometry.js';
import { openChance } from '../model/hours.js';
import { isNightAt, nights } from '../model/night.js';
import { offRouteText, placeNote, visibleMachines, visibleShops } from '../model/places.js';
import { nearestOnRoute, positionAt } from '../model/route.js';
import { arrivalText } from '../model/timing.js';
import { app } from '../state.js';
import { cursorDrawers, goTo, setCursor } from './cursor.js';

export let map = null;
export let popup = null;
let dark = false;
export const routeLine = () => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'LineString', coordinates: app.route.S.map((p) => [p[0], p[1]]) },
});
export const nightLine = () => ({
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'MultiLineString',
    coordinates: nights.map(([a, b]) => [
      positionAt(a),
      ...app.route.S.filter((p) => p[3] > a && p[3] < b).map((p) => [p[0], p[1]]),
      positionAt(b),
    ]),
  },
});
export const shopPoints = () => ({
  type: 'FeatureCollection',
  features: visibleShops().flatMap((s) => {
    let o = 1;
    if (s.kind !== 'water') {
      const q = openChance(s);
      if (q.closed && $('openonly').checked) return [];
      if (s.sh === 0 || q.ch == null) o = 0.35;
    } // unknown hours and pumps without a shop are faded
    return [
      {
        type: 'Feature',
        properties: { id: s.id, c: KINDS[s.kind][dark ? 2 : 1], o },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
      },
    ];
  }),
});
export const machinePoints = () => ({
  type: 'FeatureCollection',
  features: visibleMachines()
    .filter((s) => !($('openonly').checked && openChance(s).closed))
    .map((s) => ({
      type: 'Feature',
      properties: { id: s.id },
      geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
    })),
});
export function initMap() {
  const b = app.route.S.reduce(
    (b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])],
    [180, 90, -180, -90],
  );
  $('fit').onclick = () => {
    app.focusKm = null;
    setCursor(null);
    map?.fitBounds(b, { padding: { top: 44, bottom: 44, left: 30, right: 44 }, duration: 0 });
  };
  if (map) {
    map.resize();
    map.fitBounds(b, { padding: { top: 44, bottom: 44, left: 30, right: 44 }, duration: 0 });
    return;
  }
  try {
    map = new maplibregl.Map({
      container: 'map',
      style: 'https://tiles.openfreemap.org/styles/liberty',
      bounds: b,
      fitBoundsOptions: { padding: { top: 44, bottom: 44, left: 30, right: 44 } },
    });
  } catch (e) {
    map = null;
    $('map').textContent = 'The map could not start. Shops and lists still work.';
    return;
  }
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
  map.addControl(new maplibregl.ScaleControl());
  dark = false;
  map.on('style.load', () => {
    map.addSource('r', { type: 'geojson', data: routeLine() });
    map.addSource('n', { type: 'geojson', data: nightLine() });
    map.addSource('s', { type: 'geojson', data: shopPoints() });
    map.addSource('m', { type: 'geojson', data: machinePoints() });
    const ln = (id, source, c, w) =>
      map.addLayer({
        id,
        type: 'line',
        source,
        layout: { 'line-join': 'round' },
        paint: { 'line-color': c, 'line-width': w },
      });
    ln('r0', 'r', dark ? '#000' : '#fff', 8);
    ln('r1', 'r', dark ? '#ffd24a' : '#1f2328', 4);
    ln('n0', 'n', dark ? '#000' : '#fff', 10);
    ln('n1', 'n', dark ? '#9db8ff' : '#3a4fc4', 6);
    map.addLayer({
      id: 's',
      type: 'circle',
      source: 's',
      paint: {
        'circle-color': ['get', 'c'],
        'circle-opacity': ['get', 'o'],
        'circle-stroke-opacity': ['get', 'o'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 13, 8],
        'circle-stroke-color': dark ? '#000' : '#fff',
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0, 12, 2],
      },
    });
    // a ring, so a machine never looks like a shop
    map.addLayer({
      id: 'm',
      type: 'circle',
      source: 'm',
      paint: {
        'circle-color': dark ? '#000' : '#fff',
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 2.5, 13, 7],
        'circle-stroke-color': MACHINE_COLOURS[dark ? 1 : 0],
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 6, 1.5, 13, 4],
      },
    });
    updateTheme();
  });
  const places = ['m', 's'];
  for (const l of places) {
    map.on('mouseenter', l, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', l, () => (map.getCanvas().style.cursor = ''));
  }
  const placesAt = (e) => (map.getLayer('m') ? map.queryRenderedFeatures(e.point, { layers: places }) : []);
  map.on('click', (e) => {
    const f = placesAt(e)[0], // the topmost one
      s = f && app.shops.find((x) => x.id === f.properties.id);
    if (s) showPopup(s);
  });
  map.on('moveend', updateTheme);
  // the km under the mouse if it is on the route, give or take 22 px
  const near = (e) => {
    const l = nearestOnRoute(e.lngLat.lng, e.lngLat.lat);
    return l.off / ((78271.5 * Math.cos(e.lngLat.lat * RAD)) / 2 ** map.getZoom()) < 22 ? l.km : null;
  };
  let wait = 0;
  map.on('mousemove', (e) => {
    if (wait) return;
    wait = requestAnimationFrame(() => {
      wait = 0;
      setCursor(near(e));
    });
  });
  map.on('mouseout', () => {
    cancelAnimationFrame(wait);
    wait = 0;
    setCursor(null);
  });
  map.on('click', (e) => {
    if (placesAt(e).length) return;
    const k = near(e);
    if (k != null) goTo(k, 0);
  });
}

export function updateTheme() {
  // auto: dark once most of the route in view is ridden in the dark; a margin stops it flickering
  if (!map || !app.route) return;
  let want = $('theme').value === 'night';
  if ($('theme').value === 'auto') {
    const b = map.getBounds();
    let n = 0,
      all = 0;
    for (const p of app.route.P)
      if (b.contains([p[0], p[1]])) {
        all++;
        if (isNightAt(p[3])) n++;
      }
    want = all ? n / all > (dark ? 0.4 : 0.6) : dark;
  }
  if (want === dark) return;
  dark = want;
  map.setStyle('https://tiles.openfreemap.org/styles/' + (dark ? 'fiord' : 'liberty'), { diff: false });
}

export function showPopup(s) {
  popup?.remove();
  const d = el('div', 'pop'),
    h = openChance(s);
  d.append(
    el('b', '', s.name),
    el('span', '', `km ${s.km.toFixed(1)}, ${offRouteText(s)}, arrive ${arrivalText(s.km, 0, s)}`),
    el('span', h.c, h.t),
  );
  if (s.oh) d.append(el('span', 'sm', s.oh));
  if (placeNote(s)) d.append(el('span', 'sm', placeNote(s).trim()));
  const again = app.shops.filter((x) => x !== s && x.lat === s.lat && x.lon === s.lon && x.name === s.name);
  if (again.length)
    d.append(el('span', 'sm', `You also pass it at km ${again.map((x) => x.km.toFixed(1)).join(', ')}.`));
  const bar = el('div', 'row');
  if (s.kind === 'machine')
    d.append(
      el('span', 'warn', 'Emergency only: it may be empty, broken or locked in at night.'),
      el('span', 'sm', s.pay || ''),
    );
  else {
    const b = el('button', 'main', 'Add stop');
    b.onclick = () => {
      addStop(s);
      popup.remove();
    };
    bar.append(b);
  }
  bar.append(mapsLink(s));
  d.append(bar);
  popup = new maplibregl.Popup({ maxWidth: '320px', anchor: 'bottom', offset: 8 })
    .setLngLat([s.lon, s.lat])
    .setDOMContent(d)
    .addTo(map);
  // keep the whole box in view
  const q = popup.getElement().getBoundingClientRect(),
    m = $('map').getBoundingClientRect(),
    x = Math.min(0, q.left - m.left - 8) || Math.max(0, q.right - m.right + 50),
    y = Math.min(0, q.top - m.top - 6);
  if (x || y) map.panBy([x, y], { duration: 0 });
}

let cursorDot = null;
function moveMapDot(k) {
  if (k == null || !map) {
    cursorDot?.remove();
    cursorDot = null;
  } else {
    if (!cursorDot) {
      const e = el('div');
      e.id = 'dot';
      cursorDot = new maplibregl.Marker({ element: e }).setLngLat(positionAt(k)).addTo(map);
    } else cursorDot.setLngLat(positionAt(k));
  }
}

cursorDrawers.map = moveMapDot;

export const centreMap = (km, z) => map?.jumpTo({ center: positionAt(km), zoom: z });
export const mapsLink = (s) => {
  const a = el('a', '', 'Google Maps');
  a.href =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(`${s.name} ${s.addr || ''} ${s.lat.toFixed(5)},${s.lon.toFixed(5)}`);
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};
