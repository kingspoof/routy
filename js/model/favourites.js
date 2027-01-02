/* Favourite shops and the 24/7 setting, kept per country. */
import { DEFAULT_FAVOURITES, IGNORE_247 } from '../config.js';
import { $ } from '../dom.js';
import { readSetting } from '../storage/local.js';
import { isPetrolShop, plainText, searchText } from './places.js';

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

export function favouriteBonus(s) {
  // up to 1 h of timing for the top favourite, 9 min less per place. Longest match wins, so "Coop Pronto" is not "Coop"
  const list = $('pref')
    .value.split(/[,;\n]/)
    .map(plainText)
    .filter(Boolean);
  let i = -1;
  if (s.kind !== 'fuel' || s.sh === 1) {
    const w = searchText(s);
    list.forEach((p, k) => {
      if (w.includes(' ' + p + ' ') && (i < 0 || p.length > list[i].length)) i = k;
    });
  }
  const g = list.indexOf('petrol stations');
  if (g >= 0 && isPetrolShop(s) && (i < 0 || g < i)) i = g;
  return i < 0 ? 0 : Math.max(0.2, 1 - i * 0.15);
}
