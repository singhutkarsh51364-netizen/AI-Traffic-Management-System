// Spoken alerts with a chime. The chime does not need a voice, so the driver
// still hears something in browsers that cannot speak.
let audio = null
let current = null // Some browsers go silent if the utterance is not kept.

// Prefers an Indian English voice, then any English voice on this device.
export function chooseVoice(voices) {
  const isIndian = voice => voice.lang.replace('_', '-').toLowerCase() === 'en-in'
  const english = voices.filter(voice => voice.lang.toLowerCase().startsWith('en'))
  const local = english.filter(voice => voice.localService)
  return local.find(isIndian) ?? local[0] ?? english.find(isIndian) ?? english[0] ?? null
}

function chime() {
  if (!audio || audio.state !== 'running') return
  const now = audio.currentTime
  for (const [pitch, delay] of [[660, 0], [880, 0.18]]) {
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0.3, now + delay)
    volume.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.17)
    tone.connect(volume).connect(audio.destination)
    tone.start(now + delay)
    tone.stop(now + delay + 0.18)
  }
}

// Resolves to true once the browser really starts speaking.
function speak(text) {
  const speech = window.speechSynthesis
  if (!speech) return Promise.resolve(false)

  return new Promise(resolve => {
    const words = new SpeechSynthesisUtterance(text)
    const voice = chooseVoice(speech.getVoices())
    if (voice) words.voice = voice
    words.lang = voice?.lang ?? 'en-US'
    words.onstart = () => resolve(true)
    words.onend = () => resolve(false)
    words.onerror = () => resolve(false)
    setTimeout(() => resolve(false), 4000)
    current = words
    speech.resume()
    speech.speak(current)
  })
}

// Browsers allow sound only after a click, so call this from a click handler.
export async function startAlerts() {
  try {
    audio ??= new AudioContext()
    await audio.resume()
  } catch {
    // No chime on this browser. Speech may still work.
  }
  chime()
  return speak('Voice alerts are on.')
}

export function alertDriver(text) {
  chime()
  speak(text)
  navigator.vibrate?.(300)
}

export function stopAlerts() {
  window.speechSynthesis?.cancel()
}
