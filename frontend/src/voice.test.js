import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseVoice } from './voice.js'

const voice = (name, lang, localService = true) => ({ name, lang, localService })

test('prefers Indian English, then any local English voice', () => {
  const david = voice('David', 'en-US')
  const heera = voice('Heera', 'en-IN')
  const online = voice('Online', 'en-IN', false)
  const hindi = voice('Hindi', 'hi-IN')
  assert.equal(chooseVoice([david, heera]), heera)
  assert.equal(chooseVoice([hindi, online, david]), david)
  assert.equal(chooseVoice([hindi, online]), online)
  assert.equal(chooseVoice([hindi]), null)
  assert.equal(chooseVoice([]), null)
})
