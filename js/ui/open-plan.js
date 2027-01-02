/* Puts a plan on the screen, or clears the screen. */
import { findShops, searchIdle, stopSearch } from '../actions/find-shops.js';
import { FUEL_INPUTS } from '../config.js';
import { $ } from '../dom.js';
import { hooks } from '../hooks.js';
import { countListed } from '../model/places.js';
import { buildRoute, nearestOnRoute } from '../model/route.js';
import { updatePace } from '../model/timing.js';
import { app } from '../state.js';
import { rememberOpen } from '../storage/local.js';
import { compactPoints, contentKey, decisionKey, planData, save } from '../storage/save.js';
import { initMap, popup } from './map.js';

function restorePlan(p) {
  for (const i of ['speed', 'watt', 'kg', 'down', ...FUEL_INPUTS, ...(p.slow ? ['fast', 'slow'] : [])])
    if (p[i] != null) $(i).value = p[i];
  if (p.start != null) $('start').value = p.start;
  if (p.cc) {
    $('cc').value = p.cc;
    app.countryKnown = !!p.ccSet;
  }
  const moved = Math.abs((p.len || 0) - app.route.km) > 0.5;
  app.stops = (p.stops || []).map((s) => ({ ...s, id: app.nextId++ }));
  app.shops = p.shops || [];
  if (!moved) {
    if (p.missing?.length) app.unsearched = p.missing;
    app.wideSearched = p.wide || [];
  }
  if (moved) {
    for (const s of app.stops) if (s.lat != null) Object.assign(s, nearestOnRoute(s.lon, s.lat));
    app.shops = app.shops.map((s) => ({ ...s, ...nearestOnRoute(s.lon, s.lat) })).filter((s) => s.off <= 5000);
  }
}

export function showPlan(name, pts, p, c) {
  const stay = !!(c && app.version && app.route && c.rid === app.version.rid); // another version of the same route keeps the view, so the two are easy to compare
  stopSearch();
  app.loading = app.suggestAgain = false;
  app.resume = null;
  popup?.remove();
  if (!$('msg').keep) $('msg').hidden = true;
  app.version = c || null;
  app.route = buildRoute(name, pts);
  app.stops = [];
  app.shops = [];
  app.unsearched = null;
  app.wideSearched = [];
  app.countryKnown = false;
  app.removedPlaces.clear();
  $('sstat').replaceChildren();
  $('find').textContent = 'Find shops';
  if (!stay) {
    app.focusKm = app.cursorKm = null;
    app.windowStart = 0;
    $('zoom').value = 0;
    $('from').value = 0;
  }
  if (p) restorePlan(p);
  $('drop').hidden = true;
  $('app').hidden = false;
  $('save').disabled = $('print').disabled = false;
  $('fstat').textContent = app.shops.length
    ? countListed(app.shops) + ' places loaded.'
    : 'Looks up supermarkets, bakeries, petrol stations and water within 1 km, from OpenStreetMap.';
  updatePace();
  hooks.setHeaderHeight();
  if (!stay) initMap();
  hooks.renderStops();
  if (!stay) $('fit').onclick(); // again, now that the header has its final height
  if (app.version) {
    app.version.pts ??= compactPoints();
    if (app.version.rev) {
      if (!app.version.late) {
        app.version.key = decisionKey(planData());
        app.version.all = contentKey(app.version.key);
      }
      app.version.late = false;
    }
    rememberOpen();
  }
  const go = p?.pend;
  save();
  if (app.unsearched) searchIdle();
  if (go === 'sug') hooks.suggestStops(true);
  else if (app.unsearched && go === 'all') findShops();
  hooks.renderPlanLists();
}

export function closePlan() {
  stopSearch();
  app.loading = app.suggestAgain = false;
  app.resume = app.unsearched = null;
  app.route = app.version = null;
  app.stops = [];
  app.shops = [];
  popup?.remove();
  rememberOpen();
  $('app').hidden = $('sum').hidden = true;
  $('drop').hidden = false;
  $('save').disabled = $('print').disabled = true;
  $('name').textContent = 'Ride stop planner';
  hooks.renderVersions();
  hooks.setHeaderHeight();
}
