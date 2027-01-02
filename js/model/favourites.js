/* Favourite shops: how much better a favourite is than any other shop. */
import { settings } from '../settings.js';
import { isPetrolShop, plainText, searchText } from './places.js';

export function favouriteBonus(s) {
  // up to 1 h of timing for the top favourite, 9 min less per place. Longest match wins, so "Coop Pronto" is not "Coop"
  const list = settings.favourites
    .split(/[,;\n]/)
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
