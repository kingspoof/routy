/* Saves every change into the open version. */
import { FUEL_INPUTS } from '../config.js';
import { $, toast } from '../dom.js';
import { hooks } from '../hooks.js';
import { arrival } from '../model/timing.js';
import { app } from '../state.js';
import { db, newId, transaction } from './database.js';
import { draftKey, oldPlanKey, rememberOpen, removeDraft } from './local.js';

// the last save failed
export let saveFailed = false;
export const compactPoints = () => app.route.P.map((p) => [+p[0].toFixed(5), +p[1].toFixed(5), p[2], +p[3].toFixed(4)]);
export const planData = () => ({
  v: 1,
  name: app.route.name,
  speed: $('speed').value,
  start: $('start').value,
  cc: $('cc').value,
  ccSet: app.countryKnown,
  len: app.route.km,
  stops: app.stops,
  shops: app.shops,
  missing: app.unsearched,
  wide: app.wideSearched,
  pend: app.resume,
  watt: $('watt').value,
  kg: $('kg').value,
  fast: $('fast').value,
  slow: $('slow').value,
  down: $('down').value,
  ...Object.fromEntries(FUEL_INPUTS.map((i) => [i, $(i).value])),
});
export const decisionKey = (p) =>
  JSON.stringify([
    ...['speed', 'start', 'cc', 'watt', 'kg', 'fast', 'slow', 'down', ...FUEL_INPUTS].map((i) => p[i]),
    (p.stops || []).map(({ id, ...s }) => s),
  ]); // what you decide, without the loaded shops
export const contentKey = (key) =>
  [key, app.shops.length, app.unsearched?.length, app.wideSearched.length, app.resume].join();
/* Every change is saved into the open version. Its rev tells whether another tab has changed it since.
   Without IndexedDB the page falls back to one plan per route name in localStorage. */
export function save() {
  if (!app.route) return;
  if (!db) {
    try {
      localStorage.setItem(oldPlanKey(app.route.name), JSON.stringify(planData()));
      localStorage.setItem('rsp:last', JSON.stringify({ name: app.route.name, pts: compactPoints() }));
      saveFailed = false;
    } catch (e) {
      if (!saveFailed) toast('This browser could not remember the plan. Use “Save plan as file” to keep it.');
      saveFailed = true;
    }
    return;
  }
  const c = app.version;
  if (!c) return;
  const p = planData(),
    key = decisionKey(p),
    all = contentKey(key);
  if (c.rev && all === c.all) return;
  if (!c.rev || key !== c.key) c.updated = Date.now();
  c.key = key;
  c.all = all;
  c.next = { p, m: { start: p.start, n: app.stops.length, fin: +arrival(app.route.km + 1e-6), km: app.route.km } };
  writeDraft(c, p);
  if (!c.busy) c.busy = storeQueued(c);
}

function writeDraft(c, { shops, missing, wide, pend, ...p }) {
  try {
    localStorage.setItem(draftKey(c.id), JSON.stringify({ revs: [c.rev, c.going], p }));
  } catch (e) {}
}

async function storeQueued(c) {
  while (c.next) {
    const n = c.next;
    c.next = null;
    try {
      await writeVersion(c, n);
      if (saveFailed) {
        saveFailed = false;
        hooks.renderVersions();
      }
    } catch (e) {
      c.all = '';
      if (!saveFailed) {
        saveFailed = true;
        toast('This browser could not save your last changes. Use “Save plan as file” to keep them.');
        hooks.renderVersions();
      }
    }
  }
  c.busy = null;
  if (!$('plans').hidden) hooks.renderAllPlans();
}

async function writeVersion(c, { p, m }) {
  const rev = (c.going = newId()),
    was = c.id;
  let id = c.id,
    name = c.name,
    made = c.made,
    clash = false;
  await transaction((L, D, G) => {
    L.get(c.id).onsuccess = (e) => {
      const old = e.target.result;
      clash = !!c.rev && old?.rev !== c.rev;
      if (clash) {
        id = newId();
        name = c.name + ' (copy)';
        made = Date.now();
      } else if (old) name = old.name;
      L.put({ id, rid: c.rid, route: c.route, name, made, updated: c.updated, rev, ...m });
      D.put({ ...p, id });
      G.get(c.rid).onsuccess = (g) => {
        if (!g.target.result) G.put({ id: c.rid, name: c.route, pts: c.pts });
      };
    };
  });
  Object.assign(c, { id, name, made, rev });
  if (!c.next || id !== was) removeDraft(was);
  if (clash && c === app.version) {
    rememberOpen();
    hooks.renderVersions();
    toast(`This version was changed or deleted in another tab. Your changes here are kept as “${name}”.`);
  }
}
