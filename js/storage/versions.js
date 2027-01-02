/* Opens, copies, renames and deletes versions, and opens GPX and plan files. */
import { stopSearch } from '../actions/find-shops.js';
import { toast } from '../dom.js';
import { hooks } from '../hooks.js';
import { parseGpx } from '../model/gpx.js';
import { buildRoute, isSameRoute } from '../model/route.js';
import { app } from '../state.js';
import { db, dbGet, dbList, newId, ready, transaction } from './database.js';
import { forgetOldPlan, readDraft, readOldPlan, removeDraft } from './local.js';
import { compactPoints, decisionKey, save, saveFailed } from './save.js';

let lastStep = ready;
export const inTurn = (f) =>
  (lastStep = lastStep
    .then(f)
    .catch((e) =>
      toast(
        e instanceof SyntaxError
          ? 'This is not a readable plan file.'
          : e?.name && e.name !== 'Error'
            ? 'This browser could not read or change its saved plans.'
            : e.message,
      ),
    )); // one at a time
// open another plan although the last save failed
let openAnyway = false;
async function allSaved(retry) {
  // everything saved before another plan opens
  save();
  while (app.version?.busy) await app.version.busy;
  if (!saveFailed || openAnyway || !app.version) {
    openAnyway = false;
    return true;
  }
  toast(
    `“${app.version.name}” has changes this browser could not save. Use “Save plan as file” first.`,
    () => {
      openAnyway = true;
      inTurn(retry);
    },
    { label: 'Open the other plan anyway' },
  );
  return false;
}

export const freeName = (list, want = 'Version 1') => {
  const has = new Set(list.map((m) => m.name));
  if (!has.has(want)) return want;
  const b = want.replace(/ \d+$/, '');
  let n = 2;
  while (has.has(b + ' ' + n)) n++;
  return b + ' ' + n;
};
export const newestFirst = (l) => [...l].sort((a, b) => b.updated - a.updated);
export async function openVersion(id) {
  if (app.version?.id === id || !(await allSaved(() => openVersion(id)))) return;
  const [m, p] = await Promise.all([dbGet('list', id), dbGet('data', id)]),
    g = m && (await dbGet('routes', m.rid));
  if (!m || !p || !g) {
    hooks.renderVersions();
    throw Error('This version is no longer there.');
  }
  const d = readDraft(id),
    late = d?.revs?.includes(m.rev) && decisionKey(d.p) !== decisionKey(p);
  if (!late) removeDraft(id);
  hooks.showPlan(m.route, g.pts, late ? { ...p, ...d.p } : p, { ...m, pts: g.pts, late });
}

/* A GPX opens the version you changed last on that route. A plan file, or a plan from before versions, is added as a version of its own. */
export async function openRoute(name, pts, p, old) {
  if (!db) return hooks.showPlan(name, pts, p || readOldPlan(name));
  if (!(await allSaved(() => openRoute(name, pts, p, old)))) return;
  const list = newestFirst((await dbList()).filter((m) => m.route === name)),
    T = buildRoute(name, pts);
  let rid = null,
    note = '';
  for (const r of new Set(list.map((m) => m.rid))) {
    const g = await dbGet('routes', r);
    if (g && isSameRoute(g.pts, T)) {
      rid = r;
      pts = g.pts;
      break;
    }
  }
  const mine = list.filter((m) => m.rid === rid);
  if (p) {
    for (const m of mine)
      if (decisionKey((await dbGet('data', m.id)) || {}) === decisionKey(p)) {
        await openVersion(m.id);
        if (old) forgetOldPlan(name);
        else toast(`This plan is already in your list as “${m.name}”.`);
        return;
      }
  } else if (mine.length) return openVersion(mine[0].id);
  else if ((old = readOldPlan(name))) p = old;
  else if (list.length) {
    p = await dbGet('data', list[0].id);
    if (p) {
      p = { ...p, len: -1, pend: null };
      note = `The route changed, so this is a new plan with the stops from “${list[0].name}”. The old one is under “All plans”.`;
    }
  }
  hooks.showPlan(name, pts, p, {
    id: newId(),
    rid: rid || newId(),
    route: name,
    made: Date.now(),
    name: freeName(mine, (p && !note && typeof p.version === 'string' && p.version.trim()) || undefined),
  });
  app.version.pts = compactPoints();
  if (note) toast(note);
  const c = app.version;
  while (c.busy) await c.busy;
  if (old && c.rev) forgetOldPlan(name);
}

export const loadFile = (f) =>
  f &&
  inTurn(async () => {
    const t = await f.text();
    if (/\.json$/i.test(f.name)) {
      const p = JSON.parse(t);
      if (!Array.isArray(p?.pts) || !p.name) throw Error('This is not a plan saved by this page.');
      const { pts, ...rest } = p;
      await openRoute(p.name, pts, rest);
    } else {
      const { pts, note } = parseGpx(t);
      await openRoute(f.name.replace(/\.gpx$/i, ''), pts);
      if (note) toast(note, null, { keep: true });
    }
  });
export async function copyVersion(id, want) {
  if (app.version?.id === id) {
    save();
    while (app.version.busy) await app.version.busy;
    if (saveFailed)
      throw Error('This browser could not save, so there is no new version. Use “Save plan as file” to keep this one.');
  }
  const m = await dbGet('list', id),
    p = await dbGet('data', id);
  if (!m || !p) {
    hooks.renderVersions();
    throw Error('This version is no longer there.');
  }
  const n = {
    ...m,
    id: newId(),
    rev: newId(),
    made: Date.now(),
    updated: Date.now(),
    name: freeName(
      (await dbList()).filter((x) => x.rid === m.rid),
      want || m.name,
    ),
  };
  await transaction((L, D) => {
    L.put(n);
    D.put({ ...p, id: n.id });
  });
  navigator.storage?.persist?.().catch(() => {});
  return n;
}

export async function renameVersion(id, want) {
  want = want.trim();
  const l = await dbList(),
    m = l.find((x) => x.id === id);
  if (!m || !want || want === m.name) return;
  const name = freeName(
    l.filter((x) => x.rid === m.rid && x.id !== id),
    want,
  );
  await transaction((L) => {
    L.get(id).onsuccess = (e) => e.target.result && L.put({ ...e.target.result, name });
  });
  if (app.version?.id === id) app.version.name = name;
}

export async function deleteVersion(id) {
  const was = app.version?.id === id;
  if (was) {
    save();
    while (app.version.busy) await app.version.busy;
  }
  const m = await dbGet('list', id),
    p = await dbGet('data', id),
    g = m && (await dbGet('routes', m.rid));
  if (!m) return;
  removeDraft(id);
  await transaction((L, D, G) => {
    L.delete(id);
    D.delete(id);
    L.getAll().onsuccess = (e) => {
      if (!e.target.result.some((x) => x.rid === m.rid)) G.delete(m.rid);
    };
  });
  if (was) {
    stopSearch();
    app.version = null;
    const l = newestFirst(await dbList()),
      n = l.find((x) => x.rid === m.rid) || l[0];
    if (n) await openVersion(n.id);
    else hooks.closePlan();
  }
  toast(
    `“${m.name}” deleted.`,
    () =>
      inTurn(async () => {
        await transaction((L, D, G) => {
          L.put(m);
          D.put(p);
          G.put(g);
        });
        if (was) await openVersion(id);
        hooks.renderPlanLists();
      }),
    { keep: true },
  );
}
