import assert from 'node:assert/strict'
import test from 'node:test'
import {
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

test('accident-prone needs both an accident and a High or Medium level', () => {
  const road = {
    accidentCount: 1, riskLevel: 'High',
    startLatitude: 28.6, startLongitude: 77.4, endLatitude: 28.7, endLongitude: 77.5
  }
  assert.equal(isAccidentProne(road), true)
  assert.equal(isAccidentProne({ ...road, accidentCount: 0 }), false)
  assert.equal(isAccidentProne({ ...road, riskLevel: 'Low' }), false)
})
