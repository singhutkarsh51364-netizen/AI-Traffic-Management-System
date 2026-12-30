import assert from 'node:assert/strict'
import test from 'node:test'
import { findNearbyStretch, getCumulativeDistances } from './geo.js'
import { describeSpots, findSpotsOnRoute, readKerala, readMohali, readNews, shortenList } from './indiaPlaces.js'
import { compareKnownRisk, getNextWarning, isAccidentProne } from './tripService.js'

function makeRoute(path) {
  const distances = getCumulativeDistances(path)
  return { path, distances, length: distances[distances.length - 1] }
}

const kerala = (latitude, longitude, priority = 1) =>
  readKerala([latitude, longitude, 'Test Junction', 59, 1, priority], 0)

test('only priority places count as black spots, and one crash gives no rating', () => {
  assert.equal(kerala(9, 76, 1).riskLevel, 'BlackSpot')
  assert.ok(isAccidentProne(kerala(9, 76, 1)))
  assert.equal(kerala(9, 76, 0).riskLevel, 'Recorded')
  assert.ok(!isAccidentProne(kerala(9, 76, 0)))
  assert.equal(readNews([9, 76, 'Alni', '2022-01', 4], 0).riskLevel, null)
})

test('describes the records with their numbers and time', () => {
  assert.equal(kerala(9, 76).details, '59 serious accidents and 1 death from 2018 to 2020.')
  assert.equal(
    readMohali([30.7, 76.6, 'Sahauran Turn', 13, 9], 0).details,
    '13 accidents and 9 deaths from 2016 to 2018.'
  )
  assert.match(readNews([9, 76, 'Alni', '2022-01', 1], 0).details, /^1 person died, reported in January 2022\./)
  assert.match(readNews([9, 76, 'Alni', '2022-01', 4], 0).details, /^4 people died/)
})

test('finds spots on the route in driving order, with the length of a black spot', () => {
  const route = makeRoute([[9, 76], [9, 76.1]])
  const found = findSpotsOnRoute(route, [kerala(9.0005, 76.08), kerala(9, 76.02), kerala(9.002, 76.05)])
  assert.equal(found.length, 2)
  assert.ok(found[0].from < found[1].from)
  assert.ok(Math.abs(found[0].to - found[0].from - 500) < 1)
})

test('finds a spot beside the edge of a map square', () => {
  const route = makeRoute([[9.0099, 76], [9.0099, 76.1]])
  assert.equal(findSpotsOnRoute(route, [kerala(9.0103, 76.05)]).length, 1)
})

test('agrees with the slow exact check on a winding route', () => {
  let seed = 5
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const path = [[9, 76]]
  for (let i = 0; i < 400; i += 1) {
    const [latitude, longitude] = path[path.length - 1]
    path.push([latitude + (random() - 0.3) * 0.004, longitude + (random() - 0.4) * 0.004])
  }
  const route = makeRoute(path)
  const spots = Array.from({ length: 500 }, () => {
    const [latitude, longitude] = path[Math.floor(random() * path.length)]
    return kerala(latitude + (random() - 0.5) * 0.01, longitude + (random() - 0.5) * 0.01)
  })
  const quick = new Set(findSpotsOnRoute(route, spots).map(({ road }) => road))
  // The exact check looks every 20 m, so allow for that at the limit.
  for (const spot of spots) {
    if (findNearbyStretch(path, route.distances, [spot.point], 98)) assert.ok(quick.has(spot))
    if (!findNearbyStretch(path, route.distances, [spot.point], 102)) assert.ok(!quick.has(spot))
  }
})

test('sums up spots without a warning', () => {
  const found = [kerala(9, 76, 0), kerala(9, 76, 0), kerala(9, 76, 1), readNews([9, 76, 'A', '2022-01', 1], 0)]
    .map(road => ({ road }))
  assert.equal(describeSpots(found), '2 recorded accident spots and 1 deadly crash in the news (2022 and 2023)')
  assert.equal(describeSpots([]), '')
})

test('recorded spots give no warning', () => {
  const at = road => ({ road, from: 100, to: 600 })
  assert.equal(getNextWarning([at(kerala(9, 76, 0))], 0, 500), undefined)
  assert.ok(getNextWarning([at(kerala(9, 76, 1))], 0, 500))
})

test('a way with fewer black spots but more recorded accidents does not win', () => {
  const at = road => ({ road, from: 100, to: 600 })
  const spot = (crashes, priority) => at(readKerala([9, 76, 'X', crashes, 0, priority], 0))
  assert.ok(compareKnownRisk([spot(9, 0)], [spot(30, 1)]) < 0)
  assert.equal(compareKnownRisk([spot(20, 0), spot(20, 0)], [spot(30, 1)]), 0)
})

test('shortens long lists of names', () => {
  assert.equal(shortenList(['A', 'B']), 'A, B')
  assert.equal(shortenList(['A', 'B', 'C', 'D', 'E']), 'A, B, C and 2 more')
})
