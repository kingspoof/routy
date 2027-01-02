/* Favourite shops and the 24/7 setting, kept per country. */
import { DEFAULT_FAVOURITES, IGNORE_247 } from '../config.js';
import { $ } from '../dom.js';
import { readSetting } from '../storage/local.js';

let favouritesCountry = null;
export function loadCountrySettings() {
  const c = $('cc').value;
  if (c === favouritesCountry) return;
  favouritesCountry = c;
  $('pref').value = readSetting('pref:' + c) ?? DEFAULT_FAVOURITES[c] ?? '';
  const ignore = readSetting('no247:' + c);
  $('no247').checked = ignore != null ? ignore === '1' : !!IGNORE_247[c];
  for (const e of document.querySelectorAll('.ccn')) e.textContent = $('cc').selectedOptions[0].textContent;
}
