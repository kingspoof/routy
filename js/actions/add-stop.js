/* Adds a place to the stops. */
import { toast } from '../dom.js';
import { hooks } from '../hooks.js';
import { app } from '../state.js';
import { save } from '../storage/save.js';

export const stopFromPlace = (s) => ({
  id: app.nextId++,
  sid: s.id,
  kind: s.kind,
  sh: s.sh,
  br: s.br,
  wd: s.wd,
  name: s.name,
  oh: s.oh,
  addr: s.addr,
  lat: s.lat,
  lon: s.lon,
  km: s.km,
  off: s.off,
  side: s.side,
  min: s.kind === 'water' ? 5 : 15,
  buy: '',
});
export function addStop(s) {
  if (app.stops.some((x) => x.sid === s.id)) return toast('Already in your stops.');
  app.removedPlaces.delete(s.id);
  app.stops.push(stopFromPlace(s));
  hooks.renderStops();
  save();
}
