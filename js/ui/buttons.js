/* The buttons, opening files by choosing or dropping, and the part of the route the charts show. */
import { findShops, pauseSearch } from '../actions/find-shops.js';
import { suggestStops } from '../actions/suggest-stops.js';
import { $, el, toast } from '../dom.js';
import { app } from '../state.js';
import { compactPoints, planData, save } from '../storage/save.js';
import { loadFile } from '../storage/versions.js';
import { visibleRange } from './chart.js';
import { setCursor } from './cursor.js';
import { updateTheme } from './map.js';
import { fillPrintSheet } from './print-sheet.js';
import { renderStops } from './stop-list.js';
import { drawCharts } from './update.js';

const moveWindow = (v) => {
  app.windowStart = v;
  drawCharts();
  setCursor(null);
};
const panWindow = (n) => {
  const [a, b] = visibleRange();
  moveWindow(Math.max(0, Math.min(app.route.km - (b - a), a + n * (b - a) * 0.8)));
};

export function setUpButtons() {
  $('file').onchange = (e) => {
    loadFile(e.target.files[0]);
    e.target.value = '';
  };
  addEventListener('dragover', (e) => {
    e.preventDefault();
    document.body.classList.add('over');
  });
  addEventListener('dragleave', () => document.body.classList.remove('over'));
  addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('over');
    loadFile(e.dataTransfer.files[0]);
  });

  $('pl').onclick = () => panWindow(-1);
  $('pr').onclick = () => panWindow(1);
  $('zoom').onchange = () => moveWindow(app.focusKm != null ? app.focusKm - $('zoom').value / 2 : app.windowStart);
  $('theme').onchange = updateTheme;
  $('find').onclick = () => (app.loading ? pauseSearch() : findShops());
  $('sug').onclick = () => suggestStops();

  $('addb').onclick = () => {
    $('bform').hidden = !$('bform').hidden;
    if (app.focusKm != null) $('bkm').value = app.focusKm.toFixed(1);
    if (!$('bform').hidden) $('bkm').focus();
  };
  $('bform').onsubmit = (e) => {
    e.preventDefault();
    app.stops.push({
      id: app.nextId++,
      name: $('bname').value || 'Break',
      km: Math.min(app.route.km, +$('bkm').value),
      min: +$('bmin').value || 0,
      buy: '',
    });
    e.target.hidden = true;
    renderStops();
    save();
  };
  $('print').onclick = () => {
    if (!app.stops.length) return toast('Add a stop first.');
    fillPrintSheet();
    print();
  };
  addEventListener('beforeprint', () => app.route && fillPrintSheet());
  $('save').onclick = () => {
    const a = el('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ ...planData(), version: app.version?.name, pts: compactPoints() })], {
        type: 'application/json',
      }),
    );
    a.download = app.route.name + (app.version ? ', ' + app.version.name : '') + ' plan.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
}
