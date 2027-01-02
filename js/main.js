/* Starts the page. */
import { suggestStops } from './actions/suggest-stops.js';
import { $ } from './dom.js';
import { hooks } from './hooks.js';
import { app } from './state.js';
import { db, dbList } from './storage/database.js';
import { readLastOldPlan, readOldPlan, rememberedVersion } from './storage/local.js';
import { inTurn, newestFirst, openRoute, openVersion } from './storage/versions.js';
import { setUpButtons } from './ui/buttons.js';
import { connectSettings } from './ui/connect-settings.js';
import { setUpFields } from './ui/fields.js';
import { centreMap } from './ui/map.js';
import { closePlan, showPlan } from './ui/open-plan.js';
import { setUpPanels } from './ui/panels.js';
import { renderAllPlans, renderPlanLists, renderVersions } from './ui/plans.js';
import { setUpResizeBar } from './ui/resize-bar.js';
import { renderShops } from './ui/shop-list.js';
import { renderStops } from './ui/stop-list.js';
import { drawCharts, setHeaderHeight, update } from './ui/update.js';

Object.assign(hooks, {
  centreMap,
  closePlan,
  drawCharts,
  renderAllPlans,
  renderPlanLists,
  renderShops,
  renderStops,
  renderVersions,
  setHeaderHeight,
  showPlan,
  suggestStops,
  update,
});

connectSettings();
setUpFields();
setUpButtons();
setUpPanels();
setUpResizeBar();

const chartObserver = new ResizeObserver(() => {
  drawCharts();
});
chartObserver.observe($('prof'));
chartObserver.observe($('graph'));
chartObserver.observe($('fbox'));
addEventListener('resize', setHeaderHeight);
setHeaderHeight();
addEventListener('focus', () => {
  if (db && !$('vers').querySelector('form')) renderPlanLists();
});

// open what was open last
inTurn(async () => {
  const l = readLastOldPlan();
  if (l) return openRoute(l.name, l.pts, readOldPlan(l.name) || undefined, true);
  if (!db) return;
  const all = newestFirst(await dbList()),
    m =
      all.find((m) => m.id === rememberedVersion('sessionStorage')) ||
      all.find((m) => m.id === rememberedVersion('localStorage')) ||
      all[0];
  if (m) await openVersion(m.id);
}).then(() => {
  if (!app.route) $('drop').hidden = false;
});
