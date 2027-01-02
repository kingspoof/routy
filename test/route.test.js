import test from 'node:test';
import assert from 'node:assert/strict';
import { north, point, ride, shop } from './helpers.js';
import { app } from '../js/state.js';
import { altitudeAt, nearestOnRoute, passesOnRoute } from '../js/model/route.js';
import { addPasses, atEachPass, countListed } from '../js/model/places.js';

const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test('length, climbing and height', () => {
  ride([point(0, 0, 400), point(0, 5, 500), point(0, 10, 450)]);
  near(app.route.km, 10, 0.01);
  assert.equal(app.route.up, 100);
  near(altitudeAt(2.5), 450, 1);
});

test('a place beside the route', () => {
  ride(north(20));
  const [lon, lat] = point(0.2, 7);
  const p = nearestOnRoute(lon, lat);
  near(p.km, 7, 0.01);
  near(p.off, 200, 2);
  assert.equal(p.side, 'right');
});

test('out and back passes a place twice, closest first', () => {
  ride([point(0, 0), point(0, 20), point(0.1, 20), point(0.1, 0)]);
  const passes = passesOnRoute(...point(0.1, 5).slice(0, 2), 1000);
  assert.equal(passes.length, 2);
  near(passes[0].km, 35.1, 0.1);
  near(passes[1].km, 5, 0.1);
});

test('hairpins next to a place are one pass', () => {
  ride([point(0, 0), point(0, 10), point(0.3, 10), point(0.3, 9.6), point(0.6, 9.6), point(0.6, 20)]);
  assert.equal(passesOnRoute(...point(0.3, 9.8).slice(0, 2), 1000).length, 1);
});

test('a straight route passes once, also with a wide search', () => {
  ride(north(40));
  assert.equal(passesOnRoute(...point(2.5, 20).slice(0, 2), 3000).length, 1);
});

test('each pass is its own entry, and counts once', () => {
  ride([point(0, 0), point(0, 20), point(0.1, 20), point(0.1, 0)]);
  const [lon, lat] = point(0.1, 5);
  const list = atEachPass({ id: 'n7', kind: 'supermarket', lon, lat }, 1000);
  assert.deepEqual(
    list.map((s) => s.id),
    ['n7', 'n7@5'],
  );
  assert.equal(countListed(list), 1);
});

test('an old plan gets the second pass, once', () => {
  ride([point(0, 0), point(0, 20), point(0.1, 20), point(0.1, 0)]);
  const [lon, lat] = point(0.1, 5);
  const saved = [shop(5, { id: 'n7', lon, lat, km: 35.1, off: 0 })];
  const once = addPasses(saved, 0);
  assert.deepEqual(
    once.map((s) => s.id),
    ['n7@5', 'n7'],
  );
  assert.deepEqual(addPasses(once, 0), once);
  assert.deepEqual(
    addPasses(once, 5000).map((s) => s.id),
    ['n7@5', 'n7'],
  );
});
