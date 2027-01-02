import test from 'node:test';
import assert from 'node:assert/strict';
import { fountain, north, point, ride, shop } from './helpers.js';
import { app } from '../js/state.js';
import { settings } from '../js/settings.js';
import { stopFromPlace } from '../js/model/places.js';
import { arrival, kmAtRideHours, rideHours } from '../js/model/timing.js';
import { is247, openChance } from '../js/model/hours.js';
import { favouriteBonus } from '../js/model/favourites.js';
import { findBackup } from '../js/model/backup.js';
import { findNights, isNightAt } from '../js/model/night.js';
import { emptyZones, simulateSupply, suggestCarbs, suggestedCarbs } from '../js/model/supplies.js';
import { planRefills } from '../js/model/refills.js';
import { isFood } from '../js/model/places.js';

const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
const time = (d) => d.toTimeString().slice(0, 5);
const addStop = (place) => app.stops.push(stopFromPlace(place));

test('flat speed gives the riding time, and back', () => {
  ride(north(100), { flatSpeed: 25 });
  near(rideHours(100), 4, 0.01);
  near(kmAtRideHours(2), 50, 0.1);
});

test('uphill is slower, downhill faster up to the limit', () => {
  ride([point(0, 0, 0), point(0, 10, 600)]);
  assert.ok(rideHours(app.route.km) > 0.8);
  ride([point(0, 0, 600), point(0, 10, 0)]);
  near(rideHours(app.route.km), 10 / 40, 0.02);
});

test('stops and detours delay what comes after', () => {
  ride(north(100), { flatSpeed: 25 });
  addStop(shop(25));
  assert.equal(time(arrival(50)), '11:15');
  app.stops[0].off = 1000; // 2.6 km extra at 25 km/h
  assert.equal(time(arrival(50)), '11:21');
});

test('faster and slower change the riding time only', () => {
  ride(north(100), { flatSpeed: 25, faster: 0.1, slower: 0.2 });
  addStop(shop(25));
  assert.equal(time(arrival(50, 0, -1)), '11:03');
  assert.equal(time(arrival(50, 0, 1)), '11:39');
});

test('chance that a shop is open', () => {
  ride(north(100), { flatSpeed: 25 });
  assert.equal(openChance(shop(50)).ch, 1);
  assert.equal(openChance(shop(50, { oh: 'Mo-Su 18:00-20:00' })).closed, true);
  const edge = openChance(shop(50, { oh: 'Mo-Su 06:00-11:00' })).ch; // you pass at 11:00, give or take 12 min
  near(edge, 0.5, 0.05);
  assert.equal(openChance(shop(50, { oh: '' })).ch, undefined);
  assert.equal(openChance(shop(50, { oh: 'nonsense' })).unknown, true);
});

test('open around the clock', () => {
  assert.equal(is247(shop(1, { oh: '24/7' })), true);
  assert.equal(is247(shop(1, { oh: 'Mo-Su 00:00-24:00' })), true);
  assert.equal(is247(shop(1)), false);
});

test('favourites: best first, and the longest name wins', () => {
  settings.favourites = 'Coop Pronto, Migros, Coop';
  near(favouriteBonus(shop(1, { name: 'Coop Pronto' })), 1, 1e-9);
  near(favouriteBonus(shop(1, { name: 'Coop' })), 0.7, 1e-9);
  assert.equal(favouriteBonus(shop(1, { name: 'Volg' })), 0);
});

test('backup for a fountain: open shop close by, else the next fountain', () => {
  ride(north(100));
  const tap = fountain(50);
  app.shops = [tap, fountain(55)];
  assert.equal(findBackup(tap).s.km, 55);
  app.shops.push(shop(50.2));
  assert.equal(findBackup(tap).by, true);
  app.shops = [tap, fountain(65)];
  assert.equal(findBackup(tap), null);
});

test('the same fountain passed again is not its own backup', () => {
  ride(north(100));
  const tap = fountain(50);
  app.shops = [tap, { ...tap, id: tap.id + '@57', km: 57 }];
  assert.equal(findBackup(tap), null);
});

test('night', () => {
  ride(north(400), { flatSpeed: 25 });
  findNights();
  assert.equal(isNightAt(100), false); // 13:00
  assert.equal(isNightAt(375), true); // midnight
});

test('carbs and water run out where they should', () => {
  ride(north(200), { flatSpeed: 25, carbsAtStart: 280, carbsPerHour: 70, bottles: 1.2, waterPerHour: 0.6 });
  near(emptyZones(simulateSupply('c', 1))[0][0], 100, 0.5);
  near(emptyZones(simulateSupply('w', 1))[0][0], 50, 0.5);
  addStop(fountain(40));
  near(emptyZones(simulateSupply('w', 1))[0][0], 90, 0.5); // full again at km 40
});

test('suggested carbs last to the finish at the slow end, within what you can carry', () => {
  ride(north(150), { flatSpeed: 25, carbsAtStart: 300 });
  addStop(shop(75));
  suggestCarbs();
  const bought = suggestedCarbs.get(app.stops[0].id);
  assert.ok(bought > 0 && bought <= settings.carbsMax);
  assert.deepEqual(emptyZones(simulateSupply('c', 1.1)), []);
});

const plan = () => {
  const notes = [];
  planRefills(3, isFood, app.shops, (h) => `${h.toFixed(1)} h without a shop`, new Set(), notes, new Set());
  return { kms: app.stops.map((s) => s.km), notes };
};

test('suggests a shop about every three hours', () => {
  ride(north(200), { flatSpeed: 25, widest: 1000 });
  app.shops = [30, 60, 76, 110, 149, 180].map((km) => shop(km));
  assert.deepEqual(plan().kms, [76, 149]);
});

test('never suggests closed shops or shops without hours, and says so', () => {
  ride(north(150), { flatSpeed: 25, widest: 1000 });
  app.shops = [shop(74, { oh: '' }), shop(76, { oh: 'Mo-Su 18:00-20:00' })];
  const { kms, notes } = plan();
  assert.deepEqual(kms, []);
  assert.match(notes[0], /without a shop, km 0 to 150/);
});

test('a shop further away only when nothing is close', () => {
  ride(north(150), { flatSpeed: 25, widest: 3000 });
  const far = shop(75, { off: 2000 });
  app.wideSearched = [[0, 150, 3000]];
  app.shops = [far, shop(60)];
  assert.deepEqual(plan().kms, [60]);
  app.stops = [];
  app.shops = [far];
  assert.deepEqual(plan().kms, [75]);
});
