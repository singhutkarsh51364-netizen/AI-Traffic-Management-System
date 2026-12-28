import assert from 'node:assert/strict'
import test from 'node:test'
import {
  compareKnownRisk,
  findForks,
  findLowestRiskRoute,
  getAreaAt,
  getCoveredLength,
  getNextWarning,
  getRatedStretches,
  isAccidentProne,
  ratePart,
  riskMessages
} from './tripService.js'

const area = (riskLevel, from, to) => ({ road: { riskLevel }, from, to })

test('never tells the driver that a place is safe', () => {
  for (const message of Object.values(riskMessages)) {
    assert.doesNotMatch(message, /safe/i)
  }
})

test('the higher risk wins where roads overlap', () => {
  const areas = [area('Low', 0, 500), area('High', 200, 300)]
  assert.equal(getAreaAt(areas, 100).road.riskLevel, 'Low')
  assert.equal(getAreaAt(areas, 250).road.riskLevel, 'High')
  assert.equal(getAreaAt(areas, 900), undefined)
})

test('warns only about High and Medium roads that are close ahead', () => {
  const areas = [area('Low', 100, 200), area('Medium', 700, 900)]
  assert.equal(getNextWarning(areas, 0, 500), undefined)
  assert.equal(getNextWarning(areas, 300, 500).road.riskLevel, 'Medium')
  assert.equal(getNextWarning(areas, 800, 500), undefined)
})

test('counts overlapping data once and ignores Unknown roads', () => {
  const areas = [area('Low', 0, 300), area('High', 200, 500), area('Unknown', 600, 900)]
  assert.equal(getCoveredLength(areas), 500)
})

test('every road gets its highest recorded risk, or Unknown without records', () => {
  const areas = [
    { road: { riskLevel: 'Low', roadName: 'A' }, from: 0, to: 400 },
    { road: { riskLevel: 'High', roadName: 'B' }, from: 300, to: 500 },
    { road: { riskLevel: 'Unknown', roadName: 'C' }, from: 600, to: 900 }
  ]
  assert.deepEqual(ratePart({ from: 0, to: 450 }, areas), {
    level: 'High', metres: 150, records: ['B']
  })
  assert.equal(ratePart({ from: 0, to: 300 }, areas).level, 'Low')
  assert.equal(ratePart({ from: 0, to: 900 }, areas.slice(0, 1)).level, 'Unknown')
  assert.equal(ratePart({ from: 500, to: 1000 }, areas).level, 'Unknown')
})

test('rated stretches do not overlap and show the higher risk', () => {
  const areas = [area('Low', 0, 500), area('High', 200, 300), area('Unknown', 600, 900)]
  assert.deepEqual(getRatedStretches(areas), [
    { level: 'Low', from: 0, to: 200 },
    { level: 'High', from: 200, to: 300 },
    { level: 'Low', from: 300, to: 500 }
  ])
})

test('compares ways by High risk first, then Medium, and ignores small differences', () => {
  const high = [area('High', 0, 100)]
  const medium = [area('Medium', 0, 900)]
  assert.ok(compareKnownRisk(medium, high) < 0)
  assert.ok(compareKnownRisk(high, []) > 0)
  assert.equal(compareKnownRisk([area('High', 0, 40)], []), 0)
  assert.equal(compareKnownRisk(high, [], 100), 0)
  assert.equal(findLowestRiskRoute([high, medium]), 1)
  assert.equal(findLowestRiskRoute([[], []]), -1)
  assert.equal(findLowestRiskRoute([high]), -1)
})

test('finds where the road splits and which way has less known risk', () => {
  const chosen = { path: [[0, 0], [0, 1], [0, 2], [0, 3]], distances: [0, 100, 200, 300] }
  const other = { path: [[0, 0], [0, 1], [1, 1]], distances: [0, 100, 200] }
  const [fork] = findForks([chosen, other], [[area('High', 150, 300)], []], 0)
  assert.equal(fork.at, 100)
  assert.equal(fork.index, 1)
  assert.ok(fork.difference > 0)
  // Risk before the split is the same for both ways
  assert.equal(findForks([chosen, other], [[area('High', 0, 90)], []], 0)[0].difference, 0)
  const elsewhere = { path: [[5, 5], [6, 6]], distances: [0, 100] }
  assert.deepEqual(findForks([chosen, elsewhere], [[], []], 0), [])
})

test('accident-prone needs both an accident and a High or Medium level', () => {
  const road = {
    accidentCount: 1, riskLevel: 'High',
    startLatitude: 28.6, startLongitude: 77.4, endLatitude: 28.7, endLongitude: 77.5
  }
  assert.equal(isAccidentProne(road), true)
  assert.equal(isAccidentProne({ ...road, accidentCount: 0 }), false)
  assert.equal(isAccidentProne({ ...road, riskLevel: 'Low' }), false)
})
