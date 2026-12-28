import { findNearbyStretch, getCumulativeDistances } from './geo.js'
import { getRoadPositions } from './roadUtils.js'

// Free public services with fair-use limits: fine for a demo, not for heavy use.
// To use your own servers, set these names in frontend/.env.local
const env = import.meta.env ?? {}
const searchUrl = env.VITE_SEARCH_URL ?? 'https://nominatim.openstreetmap.org/search'
const routeUrl =
  env.VITE_ROUTE_URL ?? 'https://router.project-osrm.org/route/v1/driving'

// A road counts as "on the route" when the route passes this close to it.
export const NEARBY_METRES = 100

// Crossing over or under a long road is not the same as driving on it.
const MIN_LONG_ROAD_METRES = 300

export async function searchPlaces(text, signal) {
  const query = new URLSearchParams({
    q: text,
    format: 'jsonv2',
    limit: '5',
    countrycodes: 'in',
    // Prefer places around Ghaziabad, but still allow the rest of India.
    viewbox: '77.0,28.9,77.8,28.4'
  })
  const response = await fetch(`${searchUrl}?${query}`, { signal })
  if (!response.ok) throw new Error(`Search error: ${response.status}`)

  const places = await response.json()
  return places.map(place => ({
    label: place.display_name,
    point: [Number(place.lat), Number(place.lon)]
  }))
}

const turnNames = {
  left: 'left',
  right: 'right',
  'slight left': 'slightly left',
  'slight right': 'slightly right',
  'sharp left': 'sharply left',
  'sharp right': 'sharply right'
}

export function describeStep({ maneuver, name }) {
  const onto = name ? ` onto ${name}` : ''
  const turn = turnNames[maneuver.modifier]

  if (maneuver.type === 'depart') return name ? `Start on ${name}` : 'Start'
  if (maneuver.type === 'arrive') return 'You have reached your destination'
  if (maneuver.type === 'roundabout' || maneuver.type === 'rotary') {
    return maneuver.exit
      ? `At the roundabout, take exit ${maneuver.exit}${onto}`
      : `Enter the roundabout${onto}`
  }
  if (maneuver.modifier === 'uturn') return `Make a U-turn${onto}`
  if (maneuver.type === 'merge') return `Merge${onto}`
  if (turn) return `Turn ${turn}${onto}`
  return name ? `Continue on ${name}` : 'Continue straight'
}

// Name of the picture shown for a step.
export function getStepIcon({ type, modifier }) {
  if (type === 'arrive') return 'pin'
  if (type === 'depart') return 'straight'
  if (type === 'roundabout' || type === 'rotary') return 'roundabout'
  return modifier ?? 'straight'
}

export async function findRoutes(start, end, signal) {
  const places = [start, end].map(([lat, lng]) => `${lng},${lat}`).join(';')
  const response = await fetch(
    `${routeUrl}/${places}?alternatives=true&overview=full&geometries=geojson&steps=true`,
    { signal }
  )
  // The service answers 400 with a code when no road connects the two places.
  const result = await response.json().catch(() => null)
  if (result?.code === 'NoRoute' || result?.code === 'NoSegment') return []
  if (!response.ok || result?.code !== 'Ok') {
    throw new Error(`Route error: ${response.status}`)
  }

  return result.routes.map(route => {
    const path = route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
    const distances = getCumulativeDistances(path)
    const steps = []
    const parts = []
    let along = 0

    for (const step of route.legs.flatMap(leg => leg.steps)) {
      // Leaving a roundabout is already covered by "take exit".
      if (!step.maneuver.type.startsWith('exit ')) {
        steps.push({ text: describeStep(step), icon: getStepIcon(step.maneuver), along })
      }
      const name = step.name || step.ref || 'Road without a name'
      const last = parts[parts.length - 1]
      if (step.distance > 0) {
        if (last?.name === name) last.to = along + step.distance
        else parts.push({ name, from: along, to: along + step.distance })
      }
      along += step.distance
    }

    return {
      path,
      distances,
      length: distances[distances.length - 1],
      duration: route.duration,
      steps,
      parts
    }
  })
}

// Places from the news or from users, without a score.
export const isReported = road => road.riskLevel === 'BlackSpot' || road.riskLevel === 'UserReport'

// Accident-prone here means: a reported place, or at least one recorded accident AND a High or
// Medium rule-based score. It is not a prediction.
export function isAccidentProne(road) {
  const known =
    isReported(road) ||
    (road.accidentCount > 0 && (road.riskLevel === 'High' || road.riskLevel === 'Medium'))
  return known && getRoadPositions(road) !== null
}

// Every road with map coordinates that the route passes, in driving order.
export function findAreasOnRoute(route, roads) {
  return roads
    .flatMap(road => {
      const line = getRoadPositions(road)
      const stretch =
        line && findNearbyStretch(route.path, route.distances, line, NEARBY_METRES)
      const crossing =
        stretch && line.length > 2 && stretch.to - stretch.from < MIN_LONG_ROAD_METRES
      return stretch && !crossing ? [{ road, ...stretch }] : []
    })
    .sort((a, b) => a.from - b.from)
}

// Never says "safe": a missing accident record is not proof of safety.
export const riskMessages = {
  High: 'High risk',
  BlackSpot: 'Reported black spot',
  Medium: 'Medium risk',
  UserReport: 'Accident reported',
  Low: 'Low recorded risk',
  Unknown: 'Not enough data'
}
const levels = Object.keys(riskMessages)

// The road the driver is on now. If roads overlap, the higher risk wins.
export function getAreaAt(areas, along) {
  return areas
    .filter(area => area.from <= along && area.to >= along)
    .sort((a, b) => levels.indexOf(a.road.riskLevel) - levels.indexOf(b.road.riskLevel))[0]
}

export function getNextWarning(areas, along, limit) {
  return areas.find(
    ({ road, from }) =>
      from > along &&
      from - along <= limit &&
      (isReported(road) || road.riskLevel === 'High' || road.riskLevel === 'Medium')
  )
}

// How many metres of the route have enough data for a risk level.
export function getCoveredLength(areas) {
  let covered = 0
  let end = 0
  for (const { road, from, to } of areas) {
    if (road.riskLevel === 'Unknown') continue
    covered += Math.max(0, to - Math.max(from, end))
    end = Math.max(end, to)
  }
  return covered
}

// Gives every road of the route a rating: the highest risk recorded on it, and for
// how many metres. Without records it is Unknown, never a good rating. A Low rating
// also needs records for at least half of the road, so that one short stretch does
// not make a whole road look good.
export function ratePart(part, areas) {
  const inside = areas
    .filter(area => area.road.riskLevel !== 'Unknown')
    .map(area => ({
      ...area,
      from: Math.max(area.from, part.from),
      to: Math.min(area.to, part.to)
    }))
    .filter(area => area.to > area.from)
  const level = levels.find(name => inside.some(area => area.road.riskLevel === name))
  const worst = inside.filter(area => area.road.riskLevel === level)
  const metres = getCoveredLength(worst)
  if (!level || (level === 'Low' && metres < (part.to - part.from) / 2)) {
    return { level: 'Unknown', metres: 0, records: [] }
  }

  return {
    level,
    metres,
    records: [...new Set(worst.map(area => area.road.roadName))]
  }
}

// The rated stretches of a route, split so that the higher risk wins where they overlap.
export function getRatedStretches(areas) {
  const rated = areas.filter(area => area.road.riskLevel !== 'Unknown')
  const edges = [...new Set(rated.flatMap(area => [area.from, area.to]))].sort((a, b) => a - b)
  return edges.slice(1).flatMap((to, index) => {
    const from = edges[index]
    const level = getAreaAt(rated, (from + to) / 2)?.road.riskLevel
    return level ? [{ level, from, to }] : []
  })
}

// Black spots are counted, not measured, because the news names places and not lengths.
function countBlackSpots(areas, from) {
  return areas.filter(({ road, to }) => road.riskLevel === 'BlackSpot' && to > from).length
}

// Below this difference, two ways count as having the same known risk.
const SAME_RISK_METRES = 50

function getKnownRisk(areas, from) {
  const risk = { High: 0, Medium: 0 }
  for (const stretch of getRatedStretches(areas)) {
    if (stretch.level in risk) {
      risk[stretch.level] += Math.max(0, stretch.to - Math.max(stretch.from, from))
    }
  }
  return risk
}

// Negative when way A has less known risk than way B, positive when it has more, and
// 0 when they are about the same. High risk counts first, then reported black spots,
// then Medium risk. Reports from users are shown but not compared. Roads without data count as
// having no KNOWN risk, so this never means that a way is safe.
export function compareKnownRisk(areasA, areasB, from = 0) {
  const a = getKnownRisk(areasA, from)
  const b = getKnownRisk(areasB, from)
  const compare = level =>
    Math.abs(a[level] - b[level]) >= SAME_RISK_METRES ? a[level] - b[level] : 0
  return (
    compare('High') ||
    countBlackSpots(areasA, from) - countBlackSpots(areasB, from) ||
    compare('Medium')
  )
}

// The route with less known risk than every other one, or -1 when there is none.
export function findLowestRiskRoute(areasByRoute) {
  if (areasByRoute.length < 2) return -1
  return areasByRoute.findIndex((areas, index) =>
    areasByRoute.every(
      (other, otherIndex) => otherIndex === index || compareKnownRisk(areas, other) < 0
    )
  )
}

// The places where another route leaves the chosen one, nearest first. Routes from
// the route service share exactly the same points until they split.
export function findForks(routes, areasByRoute, selected) {
  const { path, distances } = routes[selected]
  return routes
    .flatMap((other, index) => {
      if (index === selected) return []
      const split = path.findIndex(
        (point, i) => point[0] !== other.path[i]?.[0] || point[1] !== other.path[i]?.[1]
      )
      if (split < 2) return []
      const at = distances[split - 1]
      return [{
        at,
        index,
        difference: compareKnownRisk(areasByRoute[selected], areasByRoute[index], at)
      }]
    })
    .sort((a, b) => a.at - b.at)
}

export function formatDistance(metres) {
  return metres < 1000
    ? `${Math.round(metres / 10) * 10} m`
    : `${(metres / 1000).toFixed(1)} km`
}

export function formatDuration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}
