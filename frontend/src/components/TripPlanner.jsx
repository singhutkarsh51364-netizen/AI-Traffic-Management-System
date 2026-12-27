import { useEffect, useMemo, useState } from 'react'
import PageHeader from './PageHeader'
import PlaceField from './PlaceField'
import TripDrive from './TripDrive'
import TripMap from './TripMap'
import {
  findAreasOnRoute,
  findRoutes,
  formatDistance,
  formatDuration,
  getCoveredLength,
  isAccidentProne
} from '../tripService'
import { useRoads } from '../useRoads'
import { startAlerts, stopAlerts } from '../voice'

// Set VITE_DEMO_DATA=false only after real, checked accident data is entered.
const isDemo = import.meta.env.VITE_DEMO_DATA !== 'false'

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
  const [selectedRoute, setSelectedRoute] = useState(0)
  const [message, setMessage] = useState('')
  const [tripMode, setTripMode] = useState(null)
  const [position, setPosition] = useState(null)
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
    setSelectedRoute(0)
    setMessage(other ? 'Finding routes...' : '')
  }

  function startTrip(mode) {
    setTripMode(mode)
    startAlerts().then(setVoiceWorks)
  }

  function stopTrip() {
    stopAlerts()
    setTripMode(null)
    setPosition(null)
  }

  const route = routes[selectedRoute]

  return (
    <main className="dashboard">
      <PageHeader
        title="Plan your trip"
        subtitle="Choose a destination, compare routes and see accident-prone areas"
        user={user}
        onLogout={() => {
          stopAlerts()
          onLogout()
        }}
        roadData={roadData}
      />

      {isDemo && (
        <p className="warning">
          <strong>DEMO DATA.</strong> Risk levels here are samples. Do not use them for
          real driving.
        </p>
      )}

      {roadData.error && (
        <p role="alert" className="error">
          {roadData.error} Accident-prone areas may be missing until then.
        </p>
      )}

      <div className="map-layout trip-layout">
        <aside className="trip-panel">
          {tripMode && route ? (
            <TripDrive
              voiceWorks={voiceWorks}
              route={route}
              areas={areasByRoute[selectedRoute]}
              mode={tripMode}
              onPosition={setPosition}
              onStop={stopTrip}
            />
          ) : (
            <>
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

              {message && <p role="status">{message}</p>}

              {routes.length > 0 && (
                <section>
                  <h2>Choose a route</h2>
                  <div className="routes">
                    {routes.map((option, index) => (
                      <button
                        key={index}
                        type="button"
                        className="road-item"
                        aria-pressed={index === selectedRoute}
                        onClick={() => setSelectedRoute(index)}
                      >
                        <span>
                          <strong>
                            Route {index + 1}: {formatDistance(option.length)},{' '}
                            {formatDuration(option.duration)}
                          </strong>
                          <RouteRisk route={option} areas={areasByRoute[index]} />
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="place-actions">
                    <button type="button" className="button" onClick={() => startTrip('demo')}>
                      Start demo drive
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => startTrip('gps')}
                    >
                      Start with GPS
                    </button>
                  </div>
                  <details>
                    <summary>All directions</summary>
                    <ol>
                      {route.steps.map((step, index) => (
                        <li key={index}>{step.text}</li>
                      ))}
                    </ol>
                  </details>
                </section>
              )}
            </>
          )}
        </aside>

        <TripMap
          areas={areas}
          start={start}
          end={end}
          routes={routes}
          selectedRoute={selectedRoute}
          onSelectRoute={index => {
            if (!tripMode) setSelectedRoute(index)
          }}
          points={points}
          position={position}
          picking={picking !== null}
          onPoint={point =>
            changePlace(picking, {
              label: `Point on map (${point.map(value => value.toFixed(4)).join(', ')})`,
              point
            })
          }
        />
      </div>

      <p className="note">
        Dotted red and yellow lines are accident-prone areas: roads with recorded
        accidents and a High or Medium score. Scores come from simple rules and are not
        accident probabilities. A route without a warning is not proven safe. Travel times do not include live traffic. Place names
        and routes come from free OpenStreetMap services, so the places you search
        and your chosen start and destination are sent to them.
      </p>
    </main>
  )
}

export default TripPlanner
