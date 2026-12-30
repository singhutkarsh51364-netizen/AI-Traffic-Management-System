import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

test('the Experimental ML page shows the latest training results', () => {
  assert.deepEqual(
    read('./data/mlResults.json'),
    read('../../ml-service/unusual_traffic_results.json')
  )
  assert.deepEqual(read('./data/indiaMlResults.json'), read('../../ml-service/india/results.json'))
})
