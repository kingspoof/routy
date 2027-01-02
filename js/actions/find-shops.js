/* Searches the route for shops, part by part. */
import { queryOverpass, runningRequests } from './overpass.js';
import { BACKUP_KINDS, KINDS, SERVERS } from '../config.js';
import { $ } from '../dom.js';
import { hooks } from '../hooks.js';
import { partLength, routeParts, unsearchedText } from '../model/coverage.js';
import { countListed, kindOf, machinePayment } from '../model/places.js';
import { nearestOnRoute } from '../model/route.js';
import { app } from '../state.js';
import { save } from '../storage/save.js';

let searchId = 0;
async function detectCountry(me) {
  const p = app.route.P[app.route.P.length >> 1];
  for (const u of SERVERS) {
    if (me !== searchId || app.countryKnown) return;
    try {
      const e = await queryOverpass(
        u,
        `[out:json][timeout:20];is_in(${p[1].toFixed(4)},${p[0].toFixed(4)})->.a;rel(pivot.a)[admin_level=2][boundary=administrative];out tags;`,
      );
      if (me !== searchId || app.countryKnown) return;
      const c = e
        .map((x) => (x.tags?.['ISO3166-1:alpha2'] || x.tags?.['ISO3166-1'] || '').toLowerCase())
        .find((c) => [...$('cc').options].some((o) => o.value === c));
      if (c) {
        $('cc').value = c;
        app.countryKnown = true;
        hooks.update();
        save();
        return;
      }
    } catch (e) {}
  }
}

const serverState = SERVERS.map(() => ({ until: 0, n: 0 })); // when each server may be asked again; waits grow while it is busy
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pauseSearch = () => {
  stopSearch();
  app.resume = null;
  app.suggestAgain = false;
  searchIdle();
  save();
};
export function searchIdle() {
  app.loading = false;
  $('find').textContent = app.unsearched ? (app.shops.length ? 'Load the rest' : 'Find shops') : 'Find shops';
  $('fstat').textContent = app.unsearched
    ? `${countListed(app.shops)} places so far. Not searched yet: km ${unsearchedText()}.`
    : countListed(app.shops) + ' places found.';
}

export function stopSearch() {
  searchId++;
  for (const c of runningRequests) c.abort();
}

/* One small part of the route at a time per server. Each part is saved when it arrives, so a reload carries on from there.
   The backup servers join after 8 s. A busy server gets a break of 15 s, then 30 s, up to 5 min. */
export async function findShops(only) {
  // only: load just these parts, for the suggestions. Parts with .far look for shops further from the route
  const me = ++searchId,
    queue = only || (app.unsearched ? [...app.unsearched] : routeParts()),
    later = only && app.unsearched ? app.unsearched.filter((k) => !only.includes(k)) : [],
    busy = new Set(),
    got = new Map((app.unsearched || only ? app.shops : []).map((s) => [s.id, s]));
  if (!app.unsearched && !only) app.wideSearched = [];
  const further = only?.every((k) => k.far);
  app.loading = true;
  app.resume = only ? 'sug' : 'all';
  $('find').textContent = 'Pause';
  const open = () => [...busy, ...queue],
    total = only ? only.reduce((a, k) => a + partLength(k), 0) : app.route.km,
    sync = () => {
      app.unsearched = [...open().filter((k) => !k.far), ...later];
      if (!app.unsearched.length) app.unsearched = null;
    };
  sync();
  save();
  if (!app.countryKnown) detectCountry(me);
  const stat = () => {
    const left = open().reduce((a, k) => a + partLength(k), 0),
      w = Math.ceil((Math.min(...serverState.map((x) => x.until)) - Date.now()) / 1000);
    $('fstat').textContent =
      `${Math.round(Math.max(0, total - left))} of ${Math.round(total)} km ${further ? 'searched further from the route' : only ? 'loaded around your next stops' : 'loaded'}, ${countListed([...got.values()])} places so far.` +
      (!busy.size && w > 0 ? ` The free servers are busy, next try in ${w} s.` : '') +
      ' You can keep planning. If you close the page, it carries on when you open it again.';
  };
  stat();
  const tick = setInterval(() => (me === searchId ? stat() : clearInterval(tick)), 1000);
  await Promise.all(
    SERVERS.map(async (url, n) => {
      const z = serverState[n];
      if (n) for (let i = 0; i < 8 && open().length && me === searchId; i++) await sleep(1000);
      while (me === searchId && open().length) {
        if (!queue.length || z.until > Date.now()) {
          await sleep(500);
          continue;
        }
        const k = queue.shift();
        busy.add(k);
        z.until = Date.now() + 3000;
        const a =
          `(around:${k.far ? k.far + 100 : 1100},` +
          k.map((p) => p[1].toFixed(5) + ',' + p[0].toFixed(5)).join(',') +
          ')';
        let els = null,
          why = '';
        try {
          els = await queryOverpass(
            url,
            k.far
              ? `[out:json][timeout:40];(nwr[shop~"^(supermarket|convenience|kiosk|bakery)$"][opening_hours]${a};nwr[amenity=fuel][opening_hours]${a};);out tags center;`
              : `[out:json][timeout:40];(nwr[shop~"^(supermarket|convenience|kiosk|bakery)$"]${a};nwr[amenity~"^(fuel|drinking_water|grave_yard)$"]${a};wr[landuse=cemetery]${a};node[man_made=water_tap]${a};nwr[amenity=vending_machine][vending~"(^|;) *(drinks|water)"]${a};);out tags center;`,
          );
        } catch (e) {
          why = e.message;
        }
        if (me !== searchId) return;
        busy.delete(k);
        if (!els) {
          z.until = Date.now() + Math.min(300, 15 * 2 ** z.n++) * 1000;
          if (why === 'slow' && partLength(k) > 8 && k.length > 2) {
            const m = k.length >> 1;
            const two = [k.slice(0, m + 1), k.slice(m)];
            if (k.far) for (const q of two) q.far = k.far;
            queue.unshift(...two);
          } else queue.unshift(k);
          sync();
          continue;
        }
        z.n = 0;
        z.until = Date.now() + 1500;
        for (const e of els) {
          const t = e.tags || {},
            lat = e.lat ?? e.center?.lat,
            lon = e.lon ?? e.center?.lon,
            id = e.type[0] + e.id;
          if (lat == null || got.has(id) || t.access === 'private') continue;
          const kind = kindOf(t),
            l = nearestOnRoute(lon, lat);
          if ((!KINDS[kind] && !BACKUP_KINDS[kind] && kind !== 'machine') || l.off > (k.far || 1000)) continue;
          got.set(id, {
            id,
            kind,
            ...(kind === 'fuel' ? { sh: t.shop === 'no' || t.automated === 'yes' ? 0 : t.shop ? 1 : undefined } : {}),
            name: t.name || t.brand || (kind === 'machine' ? 'Drinks machine' : BACKUP_KINDS[kind] || KINDS[kind][0]),
            ...(kind === 'machine' ? { pay: machinePayment(t) } : {}),
            ...(kind === 'tap' ? { nd: t.drinking_water === 'no' } : {}),
            br: [t.brand, t.operator].filter(Boolean).join(' '),
            wd: !!t['brand:wikidata'],
            oh: t.opening_hours || '',
            addr: [[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), t['addr:city']]
              .filter(Boolean)
              .join(', '),
            lat,
            lon,
            ...l,
          });
        }
        if (k.far) app.wideSearched.push([k[0][3], k.at(-1)[3], k.far]);
        sync();
        app.shops = [...got.values()].sort((a, b) => a.km - b.km);
        hooks.update();
        save();
      }
    }),
  );
  clearInterval(tick);
  if (me !== searchId) return;
  app.resume = null;
  searchIdle();
  hooks.drawCharts();
  save();
  if (app.suggestAgain) {
    app.suggestAgain = false;
    hooks.suggestStops(true);
  }
}
