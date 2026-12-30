import { useEffect, useMemo, useRef, useState } from 'react'
import Brand from './Brand'
import Icon from './Icon'
import PlaceField from './PlaceField'
import ReportAccident from './ReportAccident'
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
  isAccidentProne,
  riskMessages
} from '../tripService'
import { describeSpots, findSpotsOnRoute, shortenList } from '../indiaPlaces'
import { useIndiaPlaces } from '../useIndiaPlaces'
import { useRoads } from '../useRoads'
import { useMediaQuery } from '../useMediaQuery'
import { startAlerts, stopAlerts } from '../voice'

// Every road with a score counts as demo data until VITE_DEMO_DATA=false is set. Do
// that only after real, checked traffic and accident records are entered.
const scoresAreDemo = import.meta.env.VITE_DEMO_DATA !== 'false'

// Browsers give live GPS only to pages that use HTTPS.
const canUseGps = window.isSecureContext

function RouteRisk({ route, areas, spots }) {
  const prone = areas.filter(({ road }) => isAccidentProne(road))
  const covered = getCoveredLength(areas)
  const otherSpots = describeSpots(spots)
  const bends = route.bends.reduce((sum, { count }) => sum + count, 0)

  return (
    <>
      <small>
        {prone.length === 0
          ? 'No accident-prone area in our records'
          : `Accident-prone: ${shortenList(
              prone.map(({ road }) => `${road.roadName} (${riskMessages[road.riskLevel]})`)
            )}`}
      </small>
      {otherSpots && <small>Also on this route: {otherSpots}</small>}
      <small>
        {covered === 0
          ? 'Not enough data for this route'
          : `Risk data for ${formatDistance(covered)} of ${formatDistance(route.length)}. The rest has not enough data.`}
      </small>
      {bends > 0 && (
        <small>
          {bends === 1 ? '1 sharp bend' : `${bends} sharp bends`}, found from the shape of the road
        </small>
      )}
    </>
  )
}

function TripPlanner({ user, onLogout, onSessionEnd }) {
  const roadData = useRoads(onSessionEnd)
  const { spots, failed: spotsFailed } = useIndiaPlaces()
  const [start, setStart] = useState(null)
  const [end, setEnd] = useState(null)
  const [picking, setPicking] = useState(null)
  const [routes, setRoutes] = useState([])
  // null until the person chooses a route
  const [chosenRoute, setChosenRoute] = useState(null)
  const [message, setMessage] = useState('')
  const [tripMode, setTripMode] = useState(null)
  const [reporting, setReporting] = useState(false)
  const [reportPlace, setReportPlace] = useState(null)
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

  const isDemo = scoresAreDemo && roadData.roads.length > 0
  const known = useMemo(
    () => [...roadData.roads, ...roadData.places],
    [roadData.roads, roadData.places]
  )
  const areas = known.filter(isAccidentProne)
  const spotsByRoute = useMemo(
    () => routes.map(route => findSpotsOnRoute(route, spots)),
    [routes, spots]
  )
  const areasByRoute = useMemo(
    () =>
      routes.map((route, index) =>
        [
          ...findAreasOnRoute(route, known),
          ...spotsByRoute[index].filter(({ road }) => road.riskLevel)
        ].sort((a, b) => a.from - b.from)
      ),
    [routes, known, spotsByRoute]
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

  function closeReport() {
    setReporting(false)
    setReportPlace(null)
    setPicking(null)
  }

  function changePlace(which, place) {
    if (which === 'report') {
      setReportPlace(place)
      setPicking(null)
      return
    }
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
          <strong>DEMO DATA.</strong> Some roads are made-up samples. Do not use for real driving.
        </p>
      )}

      <div className="trip-stage">
        <TripMap
          areas={areas}
          routeAreas={areasByRoute[selectedRoute]}
          spots={spots}
          start={start}
          end={end}
          reportPlace={reportPlace}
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
          {spotsFailed && (
            <p role="status" className="hint">
              Some accident places outside Ghaziabad could not be loaded.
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
                    placeholder="Choose a starting point"
                    place={start}
                    picking={picking === 'start'}
                    onPick={() => setPicking(picking === 'start' ? null : 'start')}
                    onChange={place => changePlace('start', place)}
                  />
                  <PlaceField
                    title="Destination"
                    placeholder="Where to?"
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
                      <RouteRisk
                        route={option}
                        areas={areasByRoute[index]}
                        spots={spotsByRoute[index]}
                      />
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

              {user.role !== 'Guest' && !reporting && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => setReporting(true)}
                >
                  Report an accident
                </button>
              )}
              {reporting && (
                <ReportAccident
                  place={reportPlace}
                  picking={picking === 'report'}
                  onPick={() => setPicking(picking === 'report' ? null : 'report')}
                  onPlace={place => changePlace('report', place)}
                  onClose={closeReport}
                />
              )}

              <footer className="note">
                <p>
                  Purple warning marks are places in Ghaziabad that the traffic police marked as
                  accident-prone, as reported in the news. The list is not complete, and the
                  positions are approximate. Orange marks are reports from users, approved by
                  the Admin. Click a mark to see its source.
                </p>
                <p>
                  Purple dots are places with recorded accidents: 4,590 in Kerala from 2018 to 2020
                  and 92 in Mohali from 2016 to 2018. The large ones are black spots and give a
                  warning. Black dots
                  are deadly crashes across India that a newspaper reported in 2022 and 2023, only a
                  small part of all crashes. No dot does not mean safe. Click a dot to see its source.
                </p>
                <p>
                  Yellow diamonds are sharp bends, found from the shape of the road on the open
                  map. They work anywhere in India, but some bends may be missing. A bend is not
                  a record of accidents.
                </p>
                {roadData.roads.length > 0 && (
                  <p>
                    Red, yellow and green roads have a score from simple rules. It is not an
                    accident probability.
                  </p>
                )}
                <p>
                  A route without a warning is not proven safe. Travel times do not include
                  live traffic.
                </p>
                {user.role === 'Guest' && <p>Log in to report an accident.</p>}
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
