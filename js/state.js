/* What the page knows right now. Every module reads and changes it here. */
import { KINDS } from './config.js';

export const app = {
  route: null, // see model/route.js
  version: null, // the open version, see storage/save.js
  stops: [],
  shops: [], // every place found, sorted by km
  kinds: new Set(Object.keys(KINDS).filter((k) => k !== 'water')), // kinds ticked in the shop list
  machines: true, // drinks machines shown on the map
  removedPlaces: new Set(), // ids you removed, so they are not suggested again
  nextId: 1, // for stops
  countryKnown: false, // true once the country is chosen by hand or known for this route

  // searching for shops
  unsearched: null, // parts of the route still to look up, null when all are done
  wideSearched: [], // stretches already searched further away: [from km, to km, metres]
  loading: false,
  suggestAgain: false, // suggest again once the parts are in
  resume: null, // what to carry on with after a reload: 'all' or 'sug'

  // the view
  focusKm: null, // the km you clicked
  cursorKm: null, // the km under the mouse
  windowStart: 0, // first km the charts show when zoomed in
};
