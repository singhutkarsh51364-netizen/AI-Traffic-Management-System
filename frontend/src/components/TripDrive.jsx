import { useEffect, useState } from 'react'
import Icon from './Icon'
import RiskStrip from './RiskStrip'
import { locateOnPath } from '../geo'
import { getRiskColor } from '../roadUtils'
import {
  describeBends,
  formatDistance,
  formatDuration,
  getAreaAt,
  getNextWarning,
  isReported,
  riskMessages
} from '../tripService'
import { alertDriver, startAlerts, stopAlerts } from '../voice'

const WARN_AHEAD_METRES = 500
const BEND_AHEAD_METRES = 300
const OFF_ROUTE_METRES = 100
// Closer than this, a GPS position is drawn on the route line.
const SNAP_METRES = 30
const SPEEDS = [1, 8, 30]
const DEMO_TICK_MS = 100

// "High risk area", but "Reported black spot" without "area".
const nameArea = road =>
  `${riskMessages[road.riskLevel]}${isReported(road) ? '' : ' area'}`

// What to say when the road splits. It compares known risks only.
function getForkText({ difference }, areaCount) {
  if (difference < 0) return 'Your route has fewer known risks than the other road.'
  if (difference > 0) return 'The other road has fewer known risks than your route.'
  return areaCount === 0
    ? 'There is not enough data to compare the two roads.'
    : 'Both roads have about the same known risks.'
}

// Moves along the chosen route, using the demo car or the device's GPS.
function TripDrive({
  voiceWorks,
  route,
  areas,
  forks,
  isDemo,
  mode,
  carRef,
  onSwitchRoute,
  onStop
}) {
  const [along, setAlong] = useState(0)
  const [voice, setVoice] = useState(true)
  const [retest, setRetest] = useState(null)
  const canSpeak = retest ?? voiceWorks
  // How many times faster than a normal drive the demo moves.
  const [speed, setSpeed] = useState(route.duration > 900 ? 30 : 8)
  const [playing, setPlaying] = useState(mode === 'demo')
  const [offRoute, setOffRoute] = useState(null)
  const [gpsMessage, setGpsMessage] = useState('Waiting for GPS...')
  const arrived = along >= route.length - (mode === 'gps' ? 25 : 0)

  useEffect(() => {
    if (mode !== 'demo' || !playing || arrived) return
    const metresPerMs = (route.length / route.duration / 1000) * speed
    let last = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      const moved = (now - last) * metresPerMs
      last = now
      setAlong(value => Math.min(route.length, value + moved))
    }, DEMO_TICK_MS)
    return () => clearInterval(timer)
  }, [mode, playing, arrived, route, speed])

  useEffect(() => {
    if (mode !== 'gps') return
    const watch = navigator.geolocation?.watchPosition(
      ({ coords }) => {
        const point = [coords.latitude, coords.longitude]
        const place = locateOnPath(route.path, route.distances, point)
        setAlong(place.along)
        setOffRoute(place.distance > OFF_ROUTE_METRES ? place.distance : null)
        setGpsMessage('')
        carRef.current = place.distance <= SNAP_METRES ? { along: place.along } : { point }
      },
      () => {
        setOffRoute(null)
        setGpsMessage('GPS is blocked or not available. You can still preview the route.')
      },
      { enableHighAccuracy: true }
    )
    return () => {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch)
    }
  }, [mode, route, carRef])

  useEffect(() => {
    if (mode === 'demo') carRef.current = { along }
  }, [mode, along, carRef])

  const lastIndex = route.steps.length - 1
  const nextIndex = route.steps.findIndex(step => step.along > along)
  const next = arrived || nextIndex === -1 ? lastIndex : nextIndex
  const nextStep = route.steps[next]
  // Without a GPS fix, or away from the route, the place on the route is unknown.
  const placeKnown = mode === 'demo' || (!gpsMessage && offRoute === null)
  const here = getAreaAt(areas, along)
  const ahead = getNextWarning(areas, along, WARN_AHEAD_METRES)
  const level = here?.road.riskLevel ?? 'Unknown'
  const active = placeKnown && !arrived
  const fork = active
    ? forks.find(({ at }) => at > along && at - along <= WARN_AHEAD_METRES)
    : undefined
  const forkText = fork ? getForkText(fork, areas.length) : ''
  const forkSpeech = fork && fork.difference !== 0 ? `The road splits ahead. ${forkText}` : ''

  const bend = active
    ? route.bends.find(({ from, to }) => to > along && from - along <= BEND_AHEAD_METRES)
    : undefined
  const bendSpeech = bend ? `${describeBends(bend)} ahead. Slow down.` : ''

  // Each of these changes only once per road, so nothing is spoken twice.
  const hereSpeech =
    active && here && level !== 'Recorded' ? `${riskMessages[level]}${isReported(here.road) ? ':' : ' on'} ${here.road.roadName}.` : ''
  const aheadSpeech =
    active && ahead
      ? `${nameArea(ahead.road)} ahead: ${ahead.road.roadName}. Drive carefully.`
      : ''

  useEffect(() => {
    if (voice && hereSpeech) alertDriver(hereSpeech)
  }, [voice, hereSpeech])

  useEffect(() => {
    if (voice && aheadSpeech) alertDriver(aheadSpeech)
  }, [voice, aheadSpeech])

  useEffect(() => {
    if (voice && bendSpeech) alertDriver(bendSpeech)
  }, [voice, bendSpeech, bend?.from])

  useEffect(() => {
    if (voice && forkSpeech) alertDriver(forkSpeech)
  }, [voice, forkSpeech])

  function jumpTo(index) {
    setPlaying(false)
    setAlong(Math.min(route.length, route.steps[index].along))
  }

  const left = Math.max(0, route.length - along)
  const secondsLeft = (left / route.length) * route.duration
  const afterStep = arrived ? null : route.steps[next + 1]

  let previous = -1
  route.steps.forEach((step, index) => {
    if (step.along < along - 1) previous = index
  })

  return (
    <section className="drive" aria-label={mode === 'demo' ? 'Route preview' : 'GPS trip'}>
      <div className="turn-banner">
        {placeKnown ? (
          <>
            <Icon name={nextStep.icon} />
            <p>
              {!arrived && <b>{formatDistance(nextStep.along - along)}</b>}
              <span>{nextStep.text}</span>
            </p>
            {afterStep && <small><Icon name={afterStep.icon} /> Then: {afterStep.text}</small>}
          </>
        ) : (
          <>
            <Icon name="locate" />
            <p role="status">
              <span>
                {gpsMessage || `You are ${formatDistance(offRoute)} away from the route.`}
              </span>
            </p>
          </>
        )}
      </div>

      {fork && (
        <div className="fork">
          <strong>Road splits in {formatDistance(fork.at - along)}</strong>
          <p>{forkText}</p>
          <small>
            {isDemo && 'Uses made-up demo records. '}No known risk does not mean safe.
          </small>
          {fork.difference > 0 && (
            <button
              type="button"
              className="button"
              onClick={() => onSwitchRoute(fork.index)}
            >
              Take the other road
            </button>
          )}
        </div>
      )}

      {active && ahead && (
        <p className={`risk-alert ${ahead.road.riskLevel.toLowerCase()}`} role="alert">
          <Icon name="warning" />
          <span>
            <strong>
              {nameArea(ahead.road)} in {formatDistance(ahead.from - along)}
            </strong>
            {ahead.road.roadName}. Drive carefully.
          </span>
        </p>
      )}

      {bend && (
        <p className="risk-alert bend" role="alert">
          <i className="map-bend" />
          <span>
            <strong>
              {describeBends(bend)}{' '}
              {bend.from > along ? `in ${formatDistance(bend.from - along)}` : 'here'}
            </strong>
            Slow down.
          </span>
        </p>
      )}

      {placeKnown && (
        <>
          <p className="trip-left">
            {arrived ? (
              <strong>Arrived</strong>
            ) : (
              <>
                <strong>{formatDuration(secondsLeft)}</strong>
                <span>{formatDistance(left)} left, without live traffic</span>
              </>
            )}
          </p>
          <RiskStrip route={route} areas={areas} along={Math.min(along, route.length)} />
        </>
      )}

      {active && (
        <p className="risk-here">
          <i style={{ backgroundColor: getRiskColor(level) }} />
          <span>
            Here: <strong>{riskMessages[level]}</strong>
            {here && ` (${here.road.roadName})`}
          </span>
        </p>
      )}

      <div className="actions">
        {mode === 'demo' && (
          <>
            <button
              type="button"
              className="button"
              disabled={arrived}
              onClick={() => setPlaying(value => !value)}
            >
              {playing && !arrived ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={previous === -1}
              onClick={() => jumpTo(previous)}
            >
              Back
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={arrived}
              onClick={() => jumpTo(next)}
            >
              Next step
            </button>
          </>
        )}
        <button type="button" className="button danger" onClick={onStop}>End trip</button>
      </div>

      {mode === 'demo' && (
        <fieldset className="speeds">
          <legend>Preview speed. This is not your real movement.</legend>
          {SPEEDS.map(value => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              onClick={() => setSpeed(value)}
            >
              {value === 1 ? 'Normal' : `${value}x`}
            </button>
          ))}
        </fieldset>
      )}

      <div className="voice">
        <label className="check">
          <input
            type="checkbox"
            checked={voice}
            onChange={event => {
              setVoice(event.target.checked)
              stopAlerts()
            }}
          />
          Voice alerts
        </label>
        {voice && (
          <button
            type="button"
            className="button text"
            onClick={async () => {
              stopAlerts()
              setRetest(await startAlerts())
            }}
          >
            Test voice
          </button>
        )}
      </div>
      {voice && canSpeak === false && (
        <p role="status" className="hint">
          This browser did not start speaking. You will hear a chime instead. For
          spoken alerts, try Chrome or Edge, and check that this tab is not muted.
        </p>
      )}
    </section>
  )
}

export default TripDrive
