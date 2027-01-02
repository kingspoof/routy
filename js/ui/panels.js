/* The two panels on the right: settings and all plans. Only one is open at a time. */
import { $ } from '../dom.js';
import { renderAllPlans } from './plans.js';

const showPlans = (v) => {
  if (v) {
    showSettings(false);
    renderAllPlans();
  }
  $('plans').hidden = !v;
  $('plansb').setAttribute('aria-expanded', v);
  (v ? $('plansx') : $('plansb')).focus();
};

const showSettings = (v) => {
  if (v) $('plans').hidden = true;
  $('set').hidden = !v;
  $('setb').setAttribute('aria-expanded', v);
  (v ? $('setx') : $('setb')).focus();
};

export function setUpPanels() {
  $('plansb').onclick = () => showPlans($('plans').hidden);
  $('plansx').onclick = () => showPlans(false);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('plans').hidden) showPlans(false);
  });

  $('setb').onclick = () => showSettings($('set').hidden);
  $('setx').onclick = () => showSettings(false);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('set').hidden) showSettings(false);
  });
}
