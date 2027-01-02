/* The versions of this route in the header, and the list of all plans. */
import { $, el, toast } from '../dom.js';
import { dayAndTime, shortDate } from '../format.js';
import { hooks } from '../hooks.js';
import { app } from '../state.js';
import { db, dbList } from '../storage/database.js';
import { oldPlanKey, rememberOpen } from '../storage/local.js';
import { saveFailed } from '../storage/save.js';
import {
  copyVersion,
  deleteVersion,
  freeName,
  inTurn,
  newestFirst,
  openVersion,
  renameVersion,
} from '../storage/versions.js';

export const renderPlanLists = () => Promise.all([renderVersions(), $('plans').hidden ? 0 : renderAllPlans()]);
const planSummary = (m) =>
  `Start ${m.start ? shortDate(m.start) : 'not set'}, finish ${dayAndTime(new Date(m.fin))}, ${m.n} stop${m.n === 1 ? '' : 's'}`;
function nameForm(v, label, ok, off) {
  const f = el('form'),
    i = el('input'),
    b = el('button', 'main', label);
  i.value = v;
  i.maxLength = 60;
  i.setAttribute('aria-label', 'Name of the version');
  f.append(i, b);
  f.onsubmit = (e) => {
    e.preventDefault();
    if (i.value.trim()) {
      b.disabled = true;
      ok(i.value.trim());
    }
  };
  f.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      off();
    }
  };
  setTimeout(() => i.select());
  return f;
}

export async function renderVersions() {
  const box = $('vers');
  if (!db || !app.version) {
    box.replaceChildren();
    return;
  }
  const l = (await dbList().catch(() => [])).filter((m) => m.rid === app.version?.rid).sort((a, b) => a.made - b.made);
  if (!app.version) return;
  const chips = l.map((m) => {
    const b = el('button', 'chip');
    b.append(el('span', '', m.name));
    b.title = `${m.name}. ${planSummary(m)}`;
    if (m.id === app.version.id) b.setAttribute('aria-current', 'true');
    b.onclick = () => inTurn(() => openVersion(m.id));
    return b;
  });
  const add = el('button', '', '+ New version');
  add.title = 'Copies the open version, so you can try something else';
  add.onclick = () => {
    const f = nameForm(
      freeName(l, `Version ${l.length + 1}`),
      'Create',
      (n) =>
        inTurn(async () => {
          try {
            const m = await copyVersion(app.version.id, n);
            app.version = { ...m, pts: app.version.pts, key: app.version.key, all: app.version.all };
            rememberOpen();
            toast(`You are now in “${m.name}”. The version you copied stays as it was.`);
          } finally {
            renderPlanLists();
          }
        }),
      renderVersions,
    );
    add.replaceWith(f);
  };
  box.replaceChildren(...chips, add, ...(saveFailed ? [el('span', 'bad', 'Not saved')] : []));
  hooks.setHeaderHeight();
}

export async function renderAllPlans() {
  const box = $('plist');
  if (box.querySelector('form')) return;
  if (!db) {
    box.replaceChildren(
      el('p', 'bad', 'This browser does not allow a list of plans here. It remembers one plan per route.'),
    );
    return;
  }
  const l = newestFirst(await dbList()),
    out = [];
  if (box.querySelector('form')) return;
  for (const rid of new Set([app.version?.rid, ...l.map((m) => m.rid)])) {
    const g = l.filter((m) => m.rid === rid);
    if (!g.length) continue;
    const h = el('h3', '', g[0].route + ' ');
    h.append(el('span', '', g[0].km.toFixed(0) + ' km'));
    out.push(h);
    for (const m of g) {
      const now = m.id === app.version?.id,
        d = el('div', 'ver' + (now ? ' now' : '')),
        a = el('div'),
        n = el('button', 'nm', m.name),
        bar = el('div', 'row'),
        b = (t, f) => {
          const x = el('button', '', t);
          x.setAttribute('aria-label', `${t} ${m.name}`);
          x.onclick = f;
          bar.append(x);
        };
      n.onclick = () => inTurn(() => openVersion(m.id));
      if (now) n.title = 'Open now';
      a.append(
        n,
        el('div', 'sm', planSummary(m)),
        el('div', 'sm', `${now ? 'Open now, changed ' : 'Changed '}${shortDate(m.updated)}`),
      );
      if (!now) b('Open', n.onclick);
      b('Duplicate', () => inTurn(() => copyVersion(m.id)).then(renderPlanLists));
      b('Rename', () => {
        const done = () => {
            f.remove();
            renderPlanLists();
          },
          f = nameForm(m.name, 'Rename', (v) => inTurn(() => renameVersion(m.id, v)).then(done), done);
        n.replaceWith(f);
      });
      b('Delete', () => inTurn(() => deleteVersion(m.id)).then(renderPlanLists));
      d.append(a, bar);
      out.push(d);
    }
  }
  let rest = [];
  try {
    rest = Object.keys(localStorage)
      .filter((k) => k.startsWith(oldPlanKey('')))
      .map((k) => k.slice(oldPlanKey('').length));
  } catch (e) {}
  if (!out.length) out.push(el('p', '', 'No plans yet. Open a GPX to start one.'));
  if (rest.length)
    out.push(
      el(
        'p',
        'sm',
        `Also remembered from before: ${rest.join(', ')}. Open the GPX again to add ${rest.length > 1 ? 'them' : 'it'} here.`,
      ),
    );
  box.replaceChildren(...out);
}
