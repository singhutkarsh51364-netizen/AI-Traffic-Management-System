import { useEffect, useMemo, useRef, useState } from 'react'
import Brand from './Brand'
import Icon from './Icon'
import PlaceField from './PlaceField'
import RiskStrip from './RiskStrip'
import RoadRatings from './RoadRatings'
import TripDrive from './TripDrive'
import TripMap from './TripMap'
import {
  findAreasOnRoute,
  findForks,
  findLowestRiskRoute,
  findRoutes,
  formatDistance,
  formatDuration,
  getCoveredLength,
  isAccidentProne
} from '../tripService'
import { useRoads } from '../useRoads'
import { useMediaQuery } from '../useMediaQuery'
import { startAlerts, stopAlerts } from '../voice'

// Set VITE_DEMO_DATA=false only after real, checked accident data is entered.
const isDemo = import.meta.env.VITE_DEMO_DATA !== 'false'

// Browsers give live GPS only to pages that use HTTPS.
const canUseGps = window.isSecureContext

function RouteRisk({ route, areas }) {
  const prone = areas.filter(({ road }) => isAccidentProne(road))
  const covered = getCoveredLength(areas)

  return (
    <>
      <small>
        {prone.length === 0
          ? 'No accident-prone area in our records'
          : `Accident-prone: ${prone
              .map(({ road }) => `${road.roadName} (${road.riskLevel})`)
              .join(', ')}`}
      </small>
      <small>
        {covered === 0
          ? 'Not enough data for this route'
          : `Risk data for ${formatDistance(covered)} of ${formatDistance(route.length)}. The rest has not enough data.`}
      </small>
    </>
  )
}

function TripPlanner({ user, onLogout, onSessionEnd }) {
  const roadData = useRoads(onSessionEnd)
  const [start, setStart] = useState(null)
  const [end, setEnd] = useState(null)
  const [picking, setPicking] = useState(null)
  const [routes, setRoutes] = useState([])
  // null until the person chooses a route
  const [chosenRoute, setChosenRoute] = useState(null)
  const [message, setMessage] = useState('')
  const [tripMode, setTripMode] = useState(null)
  // Where the car is now. A ref, so that moving it does not redraw the page.
  const carRef = useRef(null)
  const wide = useMediaQuery('(min-width: 761px)')
  // null until the browser has been asked to speak
  const [voiceWorks, setVoiceWorks] = useState(null)

  // Find routes as soon as both places are chosen.
  useEffect(() => {
    if (!start || !end) return
    const controller = new AbortController()

    findRoutes(start.point, end.point, controller.signal)
      .then(found => {
        setRoutes(found)
        setMessage(
          found.length === 0 ? 'No driving route connects these two places.' : ''
        )
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          setMessage('The route service is not available now. Choose a place again in a minute.')
        }
      })
    return () => controller.abort()
  }, [start, end])

  const areas = roadData.roads.filter(isAccidentProne)
  const areasByRoute = useMemo(
    () => routes.map(route => findAreasOnRoute(route, roadData.roads)),
    [routes, roadData.roads]
  )
  // Suggest the route with the fewest known risks, or else the fastest one.
  const lowestRisk = findLowestRiskRoute(areasByRoute)
  const selectedRoute = chosenRoute ?? Math.max(0, lowestRisk)
  const forks = useMemo(
    () => (routes.length > 1 ? findForks(routes, areasByRoute, selectedRoute) : []),
    [routes, areasByRoute, selectedRoute]
  )
  const points = useMemo(
    () =>
      routes.length > 0
        ? routes.flatMap(route => route.path)
        : [start, end].filter(Boolean).map(place => place.point),
    [routes, start, end]
  )

  function changePlace(which, place) {
    const other = which === 'start' ? end : start
    if (which === 'start') setStart(place)
    else setEnd(place)
    setPicking(null)
    setRoutes([])
    setChosenRoute(null)
    setMessage(other ? 'Finding routes...' : '')
  }

  function swapPlaces() {
    setStart(end)
    setEnd(start)
    setPicking(null)
    setRoutes([])
    setChosenRoute(null)
    setMessage(start && end ? 'Finding routes...' : '')
  }

  function startTrip(mode) {
    setPicking(null)
    setChosenRoute(selectedRoute)
    setTripMode(mode)
    startAlerts().then(setVoiceWorks)
  }

  function stopTrip() {
    stopAlerts()
    setTripMode(null)
    carRef.current = null
  }

  const route = routes[selectedRoute]

  const { loadedAt, loading, refresh } = roadData

  return (
    <main className="trip">
      {isDemo && (
        <p className="demo-strip">
          <strong>DEMO DATA.</strong> Samples only. Do not use for real driving.
        </p>
      )}

      <div className="trip-stage">
        <TripMap
          areas={areas}
          routeAreas={areasByRoute[selectedRoute]}
          start={start}
          end={end}
          routes={routes}
          selectedRoute={selectedRoute}
          onSelectRoute={index => {
            if (!tripMode) setChosenRoute(index)
          }}
          points={points}
          carRef={tripMode && route ? carRef : null}
          leftSpace={wide ? 412 : 0}
          topSpace={wide ? 0 : 130}
          picking={picking !== null}
          onPoint={point =>
            changePlace(picking, {
              label: `Point on map (${point.map(value => value.toFixed(4)).join(' / ')})`,
              point
            })
          }
        />

        <aside className="trip-panel" aria-label="Trip">
          {roadData.error && (
            <p role="alert" className="error">
              {roadData.error} Accident-prone areas may be missing until then.
            </p>
          )}

          {tripMode && route ? (
            <TripDrive
              voiceWorks={voiceWorks}
              route={route}
              areas={areasByRoute[selectedRoute]}
              forks={forks}
              onSwitchRoute={setChosenRoute}
              isDemo={isDemo}
              mode={tripMode}
              carRef={carRef}
              onStop={stopTrip}
            />
          ) : (
            <>
              <header className="trip-header">
                <Brand />
                <button
                  type="button"
                  className="button text"
                  onClick={() => {
                    stopAlerts()
                    onLogout()
                  }}
                >
                  {user.role === 'Guest' ? 'Log in' : `Log out ${user.username}`}
                </button>
              </header>

              <div className="places">
                <div>
                  <PlaceField
                    title="Start"
                    place={start}
                    picking={picking === 'start'}
                    onPick={() => setPicking(picking === 'start' ? null : 'start')}
                    onChange={place => changePlace('start', place)}
                  />
                  <PlaceField
                    title="Destination"
                    place={end}
                    picking={picking === 'end'}
                    onPick={() => setPicking(picking === 'end' ? null : 'end')}
                    onChange={place => changePlace('end', place)}
                  />
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Swap start and destination"
                  disabled={!start && !end}
                  onClick={swapPlaces}
                >
                  <Icon name="swap" />
                </button>
              </div>

              {message && <p role="status" className="hint">{message}</p>}

              {routes.length > 0 && (
                <section className="routes" aria-label="Routes">
                  {routes.map((option, index) => (
                    <button
                      key={index}
                      type="button"
                      className="route-card"
                      aria-pressed={index === selectedRoute}
                      onClick={() => setChosenRoute(index)}
                    >
                      <span className="route-time">
                        <strong>{formatDuration(option.duration)}</strong>
                        <span>{formatDistance(option.length)}</span>
                      </span>
                      {index === lowestRisk && (
                        <span className="level best">Fewest known risks</span>
                      )}
                      <RiskStrip route={option} areas={areasByRoute[index]} />
                      <RouteRisk route={option} areas={areasByRoute[index]} />
                    </button>
                  ))}
                  <div className="actions">
                    <button
                      type="button"
                      className="button large"
                      disabled={!canUseGps}
                      onClick={() => startTrip('gps')}
                    >
                      Start trip
                    </button>
                    <button
                      type="button"
                      className="button secondary large"
                      onClick={() => startTrip('demo')}
                    >
                      Preview route
                    </button>
                  </div>
                  <p className="hint">
                    {canUseGps
                      ? 'Start trip follows your real movement with GPS. Preview plays the route by itself.'
                      : 'Start trip needs HTTPS for live GPS, and this page is not using it yet. Preview plays the route by itself.'}
                  </p>
                  <RoadRatings route={route} areas={areasByRoute[selectedRoute]} isDemo={isDemo} />
                  <details>
                    <summary>All directions</summary>
                    <ol className="steps">
                      {route.steps.map((step, index) => (
                        <li key={index}><Icon name={step.icon} />{step.text}</li>
                      ))}
                    </ol>
                  </details>
                </section>
              )}

              <footer className="note">
                <p>
                  Shaded red and yellow roads have recorded accidents and a High or Medium
                  score. On your route, red, yellow and green parts have records, and blue parts
                  have not enough data. Scores come from simple rules and are not accident probabilities. A
                  route without a warning is not proven safe. Travel times do not include live
                  traffic.
                </p>
                <p>
                  Places you search and your chosen start and destination are sent to free
                  OpenStreetMap services.
                </p>
                <p>
                  {loadedAt &&
                    `Road data loaded at ${loadedAt.toLocaleTimeString('en-IN', { timeStyle: 'short' })}. `}
                  <button type="button" className="button text" onClick={refresh} disabled={loading}>
                    {loading ? 'Loading...' : 'Refresh'}
                  </button>
                </p>
              </footer>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}

export default TripPlanner
