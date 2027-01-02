/* The input fields: fills them with what was used last, and reacts to changes. */
import { FUEL_INPUTS, KINDS } from '../config.js';
import { $, el } from '../dom.js';
import { pad2 } from '../format.js';
import { loadCountrySettings } from '../model/favourites.js';
import { app } from '../state.js';
import { readSetting, writeSetting } from '../storage/local.js';
import { save } from '../storage/save.js';
import { renderShops } from './shop-list.js';
import { showSliderValues, update } from './update.js';

export function setUpFields() {
  setUpRideFields();
  setUpShopFilters();
  setUpSuggestionSettings();
}

function setUpRideFields() {
  const tomorrow = new Date(Date.now() + 864e5);
  $('start').value = `${tomorrow.getFullYear()}-${pad2(tomorrow.getMonth() + 1)}-${pad2(tomorrow.getDate())}T09:00`;
  for (const i of ['start', 'speed', 'watt', 'kg', 'fast', 'slow', 'down', ...FUEL_INPUTS])
    $(i).value = readSetting(i) || $(i).value;

  for (const i of ['speed', 'start', 'cc', 'watt', 'kg', 'down', ...FUEL_INPUTS])
    $(i).addEventListener('input', () => {
      if (i === 'cc') app.countryKnown = true;
      else if ($(i).value) writeSetting(i, $(i).value);
      update();
      save();
    });

  let sliderTimer;
  for (const i of ['fast', 'slow'])
    $(i).oninput = () => {
      showSliderValues();
      clearTimeout(sliderTimer);
      sliderTimer = setTimeout(() => {
        writeSetting(i, $(i).value);
        update();
        save();
      }, 120);
    };
  showSliderValues();
}

function setUpShopFilters() {
  for (const k in KINDS) {
    const l = el('label'),
      i = el('input');
    i.type = 'checkbox';
    i.checked = app.kinds.has(k);
    i.id = 'k-' + k;
    i.onchange = () => {
      i.checked ? app.kinds.add(k) : app.kinds.delete(k);
      update();
    };
    const n = el('span', '', KINDS[k][0]);
    const dt = el('span', 'd');
    dt.style.cssText = 'margin:0;background:' + KINDS[k][1];
    l.append(i, dt, n);
    $('kinds').append(l);
  }
  $('machines').checked = app.machines;
  $('machines').onchange = () => {
    app.machines = $('machines').checked;
    update();
  };
  for (const i of ['off', 'openonly']) $(i).oninput = update;
  $('from').oninput = renderShops;
}

function setUpSuggestionSettings() {
  $('pref').oninput = () => {
    writeSetting('pref:' + $('cc').value, $('pref').value);
  };
  $('no247').onchange = () => {
    writeSetting('no247:' + $('cc').value, $('no247').checked ? '1' : '0');
    update();
  };
  loadCountrySettings();
  const old = readSetting('pref'); // from before there was a list per country
  if (old != null) {
    if (readSetting('pref:ch') == null) writeSetting('pref:ch', old);
    writeSetting('pref', null);
  }
  for (const i of ['shopH', 'waterH', 'wide']) {
    $(i).value = readSetting(i) ?? $(i).value;
    $(i).oninput = () => writeSetting(i, $(i).value);
  }
}
