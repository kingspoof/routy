/* Adds a place to the stops. */
import { stopFromPlace } from '../model/places.js';
import { toast } from '../dom.js';
import { hooks } from '../hooks.js';
import { app } from '../state.js';
import { save } from '../storage/save.js';

export function addStop(s) {
  if (app.stops.some((x) => x.sid === s.id)) return toast('Already in your stops.');
  app.removedPlaces.delete(s.id);
  app.stops.push(stopFromPlace(s));
  hooks.renderStops();
  save();
}
