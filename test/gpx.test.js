import test from 'node:test';
import assert from 'node:assert/strict';
import { point } from './helpers.js';
import { parseGpx } from '../js/model/gpx.js';

const trk = (...pts) =>
  `<trk><trkseg>${pts.map(([lon, lat]) => `<trkpt lon="${lon}" lat="${lat}"><ele>400</ele></trkpt>`).join('')}</trkseg></trk>`;
const gpx = (inner) => parseGpx(`<gpx xmlns="http://www.topografix.com/GPX/1/1">${inner}</gpx>`);
const A = point(0, 0),
  B = point(0, 10),
  C = point(0, 30);

test('one track', () => {
  const { pts, note } = gpx(trk(A, B, C));
  assert.equal(pts.length, 3);
  assert.equal(pts[0][2], 400);
  assert.equal(note, '');
});

test('stages that continue are joined', () => {
  const { pts, note } = gpx(trk(A, B) + trk(B, C));
  assert.equal(pts.length, 4);
  assert.equal(note, '');
});

test('of separate tracks the longest is used, and it says so', () => {
  const { pts, note } = gpx(trk(A, B) + trk(A, C));
  assert.equal(pts.length, 2);
  assert.match(note, /2 separate tracks.*30 km/);
});

test('two loops from the same place are variants', () => {
  const { pts, note } = gpx(trk(A, B, A) + trk(A, C, A));
  assert.deepEqual(pts[1].slice(0, 2), C.slice(0, 2));
  assert.match(note, /60 km/);
});

test('a planned route instead of a track, and nothing at all', () => {
  const rte = `<rte>${[A, B].map(([lon, lat]) => `<rtept lon="${lon}" lat="${lat}"/>`).join('')}</rte>`;
  assert.equal(gpx(rte).pts.length, 2);
  assert.throws(() => gpx(''), /no track or route/);
});
