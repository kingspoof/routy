/* Fixed lists: kinds of places, servers, shop brands and default favourites. */

export const KINDS = {
  supermarket: ['Supermarket', '#0b57a4', '#6db3ff'],
  convenience: ['Kiosk / convenience', '#7a3fa0', '#cf9bf5'],
  bakery: ['Bakery', '#a35400', '#ffb066'],
  fuel: ['Petrol station', '#b3201b', '#ff8a80'],
  water: ['Drinking water', '#00808a', '#5fdce6'],
};
export const BACKUP_KINDS = { grave: 'Cemetery', tap: 'Water tap' }; // only used as a last-resort backup for a fountain, not listed
// drinks machines: only shown on the map, never suggested, listed or counted on as a stop
export const MACHINE_COLOURS = ['#d6006c', '#ff7ab8'];
export const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://ovp.dresel.systems/api/interpreter',
];
export const IGNORE_247 = { ch: true }; // default per country, off elsewhere
/* Favourites per country, best first. "petrol stations" stands for the shop of any big petrol brand. Add a country here. */
export const DEFAULT_FAVOURITES = {
  ch: 'migrolino, Coop Pronto, Migros, Coop, Volg',
  de: 'REWE To Go, petrol stations, REWE, Edeka, Lidl, Aldi',
};
export const PETROL_BRANDS =
  'aral|shell|esso|totalenergies|avia|omv|eni|agip|orlen|tamoil|agrola|socar|migrol|westfalen|ruedi russel|q1|texaco|q8';
export const CHAIN = new RegExp(
  ` (${PETROL_BRANDS}|migros|migrolino|coop|volg|denner|spar|aldi|lidl|rewe|edeka|netto|penny|kaufland|marktkauf|nahkauf|nah und gut|e center|tegut|globus|famila|avec|k kiosk|billa|hofer|mpreis|carrefour|intermarche|auchan|leclerc|super u|monoprix|conad|esselunga|eurospin|kamps|backwerk) `,
);
export const FUEL_INPUTS = ['carb0', 'carbG', 'carbMax', 'bottle', 'drink'];
export const FUEL_NAMES = { c: 'Carbs', w: 'Water' };
