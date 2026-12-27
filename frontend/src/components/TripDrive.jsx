import { useEffect, useState } from 'react'
import { getPointAt, locateOnPath } from '../geo'
import { getRiskColor } from '../roadUtils'
import {
  formatDistance,
  getAreaAt,
  getNextWarning,
  riskMessages
} from '../tripService'
import { alertDriver, startAlerts, stopAlerts } from '../voice'

const WARN_AHEAD_METRES = 500
const OFF_ROUTE_METRES = 100
const DEMO_SECONDS = 60

// Moves along the chosen route, using the demo car or the device's GPS.
function TripDrive({ voiceWorks, route, areas, mode, onPosition, onStop }) {
  const [along, setAlong] = useState(0)
  const [voice, setVoice] = useState(true)
  const [retest, setRetest] = useState(null)
  const canSpeak = retest ?? voiceWorks
  const [playing, setPlaying] = useState(mode === 'demo')
  const [offRoute, setOffRoute] = useState(null)
  const [gpsMessage, setGpsMessage] = useState('Waiting for GPS...')
  const arrived = along >= route.length - (mode === 'gps' ? 25 : 0)

  useEffect(() => {
    if (mode !== 'demo' || !playing || arrived) return
    const stepSize = route.length / (DEMO_SECONDS * 5)
    const timer = setInterval(
      () => setAlong(value => Math.min(route.length, value + stepSize)),
      200
    )
    return () => clearInterval(timer)
  }, [mode, playing, arrived, route])

  useEffect(() => {
    if (mode !== 'gps') return
    const watch = navigator.geolocation?.watchPosition(
      ({ coords }) => {
        const point = [coords.latitude, coords.longitude]
        const place = locateOnPath(route.path, route.distances, point)
        setAlong(place.along)
        setOffRoute(place.distance > OFF_ROUTE_METRES ? place.distance : null)
        setGpsMessage('')
        onPosition(point)
      },
      () => {
        setOffRoute(null)
        setGpsMessage('GPS is blocked or not available. Try the demo drive.')
      },
      { enableHighAccuracy: true }
    )
    return () => {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch)
    }
  }, [mode, route, onPosition])

  useEffect(() => {
    if (mode === 'demo') onPosition(getPointAt(route.path, route.distances, along))
  }, [mode, route, along, onPosition])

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

  // Each of these changes only once per road, so nothing is spoken twice.
  const hereSpeech =
    active && here ? `${riskMessages[level]} on ${here.road.roadName}.` : ''
  const aheadSpeech =
    active && ahead
      ? `${riskMessages[ahead.road.riskLevel]} area ahead: ${ahead.road.roadName}. Drive carefully.`
      : ''

  useEffect(() => {
    if (voice && hereSpeech) alertDriver(hereSpeech)
  }, [voice, hereSpeech])

  useEffect(() => {
    if (voice && aheadSpeech) alertDriver(aheadSpeech)
  }, [voice, aheadSpeech])


  function jumpTo(index) {
    setPlaying(false)
    setAlong(Math.min(route.length, route.steps[index].along))
  }

  let previous = -1
  route.steps.forEach((step, index) => {
    if (step.along < along - 1) previous = index
  })

  return (
    <section className="drive">
      <h2>{mode === 'demo' ? 'Demo drive' : 'GPS trip'}</h2>

      {mode === 'gps' && gpsMessage && <p role="status">{gpsMessage}</p>}
      {offRoute !== null && (
        <p className="error" role="status">
          You are {formatDistance(offRoute)} away from the route.
        </p>
      )}

      {placeKnown && (
        <>
          <p className="next-step">
            {!arrived && <small>In {formatDistance(nextStep.along - along)}</small>}
            <strong>{nextStep.text}</strong>
          </p>
          {!arrived && <p>{formatDistance(route.length - along)} left</p>}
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
      {active && ahead && (
        <p className="warning" role="alert">
          {riskMessages[ahead.road.riskLevel]} area in {formatDistance(ahead.from - along)}:{' '}
          {ahead.road.roadName}. Drive carefully.
        </p>
      )}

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
      {voice && canSpeak === false && (
        <p role="status">
          This browser did not start speaking. You will hear a chime instead. For
          spoken alerts, try Chrome or Edge, and check that this tab is not muted.
        </p>
      )}
      {voice && (
        <div className="place-actions">
          <button
            type="button"
            className="button secondary"
            onClick={async () => {
              stopAlerts()
              setRetest(await startAlerts())
            }}
          >
            Test voice
          </button>
        </div>
      )}

      <div className="place-actions">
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
        <button type="button" className="button secondary" onClick={onStop}>
          End trip
        </button>
      </div>
      {mode === 'demo' && (
        <small>The demo drive moves faster than a real car and does not use GPS.</small>
      )}
    </section>
  )
}

export default TripDrive
