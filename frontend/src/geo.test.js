import assert from 'node:assert/strict'
import test from 'node:test'
import {
  distanceBetween,
  findNearbyStretch,
  findSharpBends,
  getCumulativeDistances,
  getHeadingAt,
  getPointAt,
  getTurnBetween,
  locateOnPath
} from './geo.js'

// A straight path going north: 0.01 degrees of latitude is about 1112 m.
const path = [[28.66, 77.45], [28.67, 77.45], [28.68, 77.45]]
const distances = getCumulativeDistances(path)
const near = (actual, expected, limit) =>
  assert.ok(Math.abs(actual - expected) <= limit, `${actual} is not near ${expected}`)

test('measures distance', () => {
  near(distanceBetween(path[0], path[1]), 1112, 1)
  near(distances[2], 2224, 2)
})

test('finds a point along the path', () => {
  near(getPointAt(path, distances, distances[2] / 4)[0], 28.665, 0.00001)
  assert.deepEqual(getPointAt(path, distances, 0), path[0])
  assert.deepEqual(getPointAt(path, distances, 99999), path[2])
})

test('places a GPS position on the path', () => {
  const result = locateOnPath(path, distances, [28.665, 77.451])
  near(result.along, 556, 2)
  near(result.distance, 98, 2)
})

test('finds the stretch near a road that crosses the path', () => {
  const road = [[28.67, 77.44], [28.67, 77.46]]
  const stretch = findNearbyStretch(path, distances, road, 100)
  near(stretch.from, 1012, 20)
  near(stretch.to, 1212, 20)
})

test('finds a single point and a road with many points', () => {
  const point = findNearbyStretch(path, distances, [[28.67, 77.4505]], 100)
  near(point.from, 1112, 100)
  near(point.to, 1112, 100)
  const long = [[28.665, 77.4505], [28.668, 77.4505], [28.672, 77.4505]]
  const stretch = findNearbyStretch(path, distances, long, 100)
  near(stretch.from, 556, 110)
  near(stretch.to, 1334, 110)
})

test('ignores a road that is far away', () => {
  const road = [[28.67, 77.46], [28.68, 77.46]]
  assert.equal(findNearbyStretch(path, distances, road, 100), null)
})

test('gives the direction of travel', () => {
  near(getHeadingAt(path, distances, 500), 0, 0.1)
  near(getHeadingAt(path, distances, distances[2]), 0, 0.1)
  const east = [[28.66, 77.45], [28.66, 77.46]]
  near(getHeadingAt(east, getCumulativeDistances(east), 100), 90, 0.1)
})

test('turns the short way round', () => {
  assert.equal(getTurnBetween(350, 10), 20)
  assert.equal(getTurnBetween(10, 350), -20)
  assert.equal(getTurnBetween(730, 0), -10)
})

test('finds a sharp bend from the shape of the road', () => {
  // North for 500 m, then east for 500 m.
  const corner = [[28.66, 77.45], [28.6645, 77.45], [28.6645, 77.4551]]
  const measured = getCumulativeDistances(corner)
  const bends = findSharpBends(corner, measured)
  assert.equal(bends.length, 1)
  assert.equal(bends[0].count, 1)
  near((bends[0].from + bends[0].to) / 2, 500, 15)
  assert.deepEqual(findSharpBends(corner, measured, () => true), [])
})

test('does not call a straight or gently curving road a sharp bend', () => {
  assert.deepEqual(findSharpBends(path, distances), [])
  // A quarter circle with a radius of about 300 m.
  const curve = Array.from({ length: 31 }, (_, i) => {
    const angle = (i / 30) * (Math.PI / 2)
    return [28.66 + 0.0027 * Math.sin(angle), 77.45 - 0.00307 * Math.cos(angle)]
  })
  assert.deepEqual(findSharpBends(curve, getCumulativeDistances(curve)), [])
})

test('counts bends that follow each other as one stretch', () => {
  // Three right-angle bends, 111 m apart.
  const zigzag = [[28.66, 77.45], [28.662, 77.45], [28.662, 77.45114], [28.663, 77.45114], [28.663, 77.4532]]
  const bends = findSharpBends(zigzag, getCumulativeDistances(zigzag))
  assert.equal(bends.length, 1)
  assert.equal(bends[0].count, 3)
})
