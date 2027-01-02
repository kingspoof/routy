/* The list of your stops. */
import { addStop } from '../actions/add-stop.js';
import { $, el, toast } from '../dom.js';
import { amount, dayAndTime, duration } from '../format.js';
import { hooks } from '../hooks.js';
import { backupText } from '../model/backup.js';
import { openChance } from '../model/hours.js';
import { isRefill, offRouteText, placeNote, stopClass } from '../model/places.js';
import { positionAt } from '../model/route.js';
import { fillsBottles, shortages, suggestedCarbs, supplies } from '../model/supplies.js';
import { arrival, arrivalRange, detourKm, detourText, rideHours } from '../model/timing.js';
import { app } from '../state.js';
import { save } from '../storage/save.js';
import { goTo, listRows, trackRow } from './cursor.js';
import { map, mapsLink } from './map.js';

let pins = [];
export const updaters = [];
export function renderStops() {
  app.stops.sort((a, b) => a.km - b.km || a.id - b.id);
  const ol = $('stops');
  ol.replaceChildren();
  updaters.length = 0;
  let prev = 0,
    refill = 0; // a plain break does not count as a refill
  if (!app.stops.length)
    ol.append(el('li', 'sm', 'No stops yet. Use “Suggest stops”, or find shops below and add the ones you want.'));
  listRows.clear();
  if (app.stops.length) {
    const th = el('li', 'th');
    th.setAttribute('aria-hidden', 'true');
    const last = el('span');
    last.append(el('i', '', 'Stop'), el('i', '', 'What to buy'));
    const hc = el('span', '', 'Carbs +g'),
      hw = el('span', '', 'Water +L');
    hc.style.whiteSpace = hw.style.whiteSpace = 'nowrap';
    th.append(
      el('span'),
      el('span', '', 'km'),
      el('span', '', 'Leg'),
      el('span', '', 'Arrive'),
      el('span', '', 'Min'),
      hc,
      hw,
      last,
    );
    ol.append(th);
  }
  const cell = (c, a) => {
    const d = el('div', 'c ' + c),
      b = el('span'),
      s = el('small');
    d.append(b, s);
    a.append(d);
    return (x, y, k = '') => {
      b.textContent = x;
      s.textContent = y;
      d.className = 'c ' + c + ' ' + k;
    };
  };
  const leg = (a, b, from, set, why) =>
    updaters.push(() => {
      const h = rideHours(b) - rideHours(from),
        k = h > 3 ? 'bad' : h > 2 ? 'warn' : '';
      set(`${Math.round(b - a)} km`, duration(rideHours(b) - rideHours(a)), k);
      why.className = k;
      why.textContent = k ? `${duration(h)} since your last refill, ${h > 3 ? 'too long' : 'near your limit'}. ` : '';
    });
  const left = (x, id, box) => {
      const m = el('small');
      box.append(m);
      updaters.push(() => {
        const v = supplies[x][0].arr.get(id);
        m.textContent = v < (x === 'c' ? 0.5 : 0.05) ? 'empty' : amount[x](v) + ' left';
        m.className = m.textContent === 'empty' ? 'bad' : '';
      });
    },
    lacks = (id, e) =>
      updaters.push(() =>
        e.replaceChildren(
          ...shortages(id).flatMap((q) => {
            const o = [el('span', q.c, q.t)];
            if (q.s) {
              const b = el('button', '', `Add ${q.s.name}, km ${q.s.km.toFixed(1)}`);
              b.onclick = () => addStop(q.s);
              o.push(b, ' ');
            } else if (q.none) o.push(el('span', 'warn', q.none));
            return o;
          }),
        ),
      );
  app.stops.forEach((s, i) => {
    const li = el('li', 'stop'),
      body = el('div', 'body'),
      top = el('div', 'top'),
      h = el('span'),
      why = el('span'),
      nm = el('span', 'nm', s.name),
      bd = el('button', 'no ' + stopClass(s), i + 1);
    bd.title = 'Show on the map';
    bd.setAttribute('aria-label', `Show ${s.name} on the map`);
    bd.onclick = () => goTo(s.km, 14);
    if (s.sug) nm.append(el('em', '', 'suggested'));
    const mine = () => {
        if (s.sug) {
          delete s.sug;
          nm.textContent = s.name;
        }
      },
      num = (txt, v, fn, ev, st) => {
        const i = el('input');
        i.type = 'number';
        i.min = 0;
        i.step = st;
        i.value = v;
        i.setAttribute('aria-label', `${txt}, ${s.name}`);
        i[ev] = () => {
          if (i.value !== '') fn(Math.max(0, +i.value));
        };
        return i;
      };
    const field = (x, key, txt, st) => {
      const b = el('div', 'fc'),
        i = el('input');
      i.type = 'number';
      i.min = 0;
      i.step = st;
      i.value = s[key] ?? '';
      updaters.push(() => {
        const v = x === 'w' ? (fillsBottles(s) ? 'full' : '') : suggestedCarbs.get(s.id);
        i.placeholder = v || '0';
        i.className = v ? 'auto' : '';
        i.title = txt + (v ? '. Suggested: ' + v : '');
      });
      i.setAttribute('aria-label', `${txt}, ${s.name}`);
      i.oninput = () => {
        if (i.value === '') delete s[key];
        else s[key] = Math.max(0, +i.value);
        mine();
        hooks.update();
        save();
      };
      if (!s.sid) i.onchange = () => renderStops();
      b.append(i);
      left(x, s.id, b);
      return b;
    };
    const ta = el('textarea'),
      fit = () => (ta.rows = ta.value.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 24)), 0));
    ta.placeholder = s.kind === 'water' ? 'Note' : 'Add';
    ta.setAttribute('aria-label', 'What to buy at ' + s.name);
    ta.value = s.buy;
    fit();
    ta.oninput = () => {
      s.buy = ta.value;
      fit();
      mine();
      save();
    };
    ta.onchange = () => {
      if (!s.sid) renderStops();
    };
    const info = el('div', 'info'),
      pl = [offRouteText(s), s.addr].filter(Boolean).join(', ');
    const lk = el('span'),
      dt = el('span', s.off > 1000 ? 'bad' : 'warn');
    if (detourKm(s))
      updaters.push(() => {
        dt.textContent = detourText(s) + ' ';
      });
    lacks(s.id, lk);
    info.append(why, lk, pl ? pl[0].toUpperCase() + pl.slice(1) + '. ' : '', dt, h);
    if (s.sid && s.kind === 'water') {
      const bk = el('span');
      updaters.push(() => {
        bk.textContent = ' ' + backupText(s);
        bk.className = /^ No/.test(bk.textContent) ? 'warn' : '';
      });
      info.append(bk);
    }
    if (s.sid) info.append(' ', mapsLink(s));
    const x = el('button', 'x', '×');
    x.title = 'Remove';
    x.setAttribute('aria-label', 'Remove ' + s.name);
    x.onclick = () => {
      app.stops = app.stops.filter((q) => q !== s);
      if (s.sid) app.removedPlaces.add(s.sid);
      renderStops();
      save();
      toast('Stop removed.', () => {
        app.removedPlaces.delete(s.sid);
        app.stops.push(s);
        renderStops();
        save();
      });
    };
    li.append(
      bd,
      num(
        'km',
        +s.km.toFixed(1),
        (v) => {
          s.km = Math.min(v, app.route.km);
          mine();
          renderStops();
          save();
        },
        'onchange',
        0.1,
      ),
    );
    leg(prev, s.km, refill, cell('leg', li), why);
    prev = s.km;
    if (isRefill(s)) refill = s.km;
    const e = cell('eta', li);
    updaters.push(() => {
      e(dayAndTime(arrival(s.km, s.id)), arrivalRange(s.km, s.id));
      if (s.sid) {
        const q = openChance(s, s.id);
        h.textContent = q.t + '.' + placeNote(s);
        h.className = q.c === 'sm' ? '' : q.c;
      }
    });
    top.append(nm, ta);
    body.append(top, info);
    li.append(
      num(
        'Minutes stopped',
        s.min,
        (v) => {
          s.min = v;
          mine();
          hooks.update();
          save();
        },
        'oninput',
        5,
      ),
      field('c', 'carb', 'Carbs to add in grams', 10),
      field('w', 'water', 'Water to add in litres', 0.1),
      body,
      x,
    );
    trackRow(li, s);
    ol.append(li);
  });
  if (app.stops.length) {
    const li = el('li', 'stop'),
      why = el('span'),
      b = el('div', 'body');
    li.append(el('span'), el('b', 'c', app.route.km.toFixed(1)));
    leg(prev, app.route.km, refill, cell('leg', li), why);
    const e = cell('eta', li);
    updaters.push(() => e(dayAndTime(arrival(app.route.km + 1e-6)), arrivalRange(app.route.km + 1e-6)));
    const lk = el('span', 'info'),
      fc = el('div', 'fc'),
      fw = el('div', 'fc');
    fc.style.paddingTop = fw.style.paddingTop = '3px';
    left('c', 0, fc);
    left('w', 0, fw);
    lacks(0, lk);
    b.append(el('b', 'nm', 'Finish'), ' ', why, lk);
    li.append(el('span'), fc, fw, b);
    ol.append(li);
  }
  for (const p of pins) p.remove();
  pins = map
    ? app.stops.map((s, i) => {
        const m = el('div', 'pin ' + stopClass(s), String(i + 1));
        m.title = s.name;
        return new maplibregl.Marker({ element: m, anchor: 'bottom' })
          .setLngLat(s.lat != null ? [s.lon, s.lat] : positionAt(s.km))
          .addTo(map);
      })
    : [];
  hooks.update();
}
