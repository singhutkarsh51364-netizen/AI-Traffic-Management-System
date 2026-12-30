import { nearestOnSegment } from './geo.js'

// Real accident places outside our own database. Each file is a list of small rows, made by
// ml-service/india/export_places.py.
export const sources = {
  kerala: {
    file: '/places/kerala-black-spots.json',
    name: 'NATPAC report for the Kerala Road Safety Authority',
    url: 'https://www.niyamasabha.org/codes/15kla/session_13/ans/13-02-2025/Rcd%20on%2020.02.25/u01768-130225-13-15.pdf',
    // A black spot in the report is a 500 m stretch around its middle point.
    halfLength: 250
  },
  mohali: {
    file: '/places/mohali-black-spots.json',
    name: 'Road safety report of the SAS Nagar (Mohali) traffic police',
    url: 'https://sasnagar.punjabpolice.gov.in/pdf/Road%20Accident%20Analysis.pdf',
    halfLength: 250
  },
  news: {
    file: '/places/news-crashes.json',
    name: 'Media Reported Road Traffic Crash Data, IIT Delhi (CC BY 4.0)',
    url: 'https://data.mendeley.com/datasets/bc5sv6wnd9/7',
    halfLength: 100
  }
}

export const spotColors = { priority: '#7e22ce', recorded: '#a855f7', news: '#0f172a' }

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

export function readKerala([latitude, longitude, name, crashes, deaths, priority], index) {
  return {
    id: `kerala-${index}`,
    source: 'kerala',
    style: priority ? 'priority' : 'recorded',
    // Only the report's priority places give a warning. There are thousands of others, and
    // a warning at every one would not help a driver.
    riskLevel: priority ? 'BlackSpot' : 'Recorded',
    crashes,
    roadName: name,
    point: [latitude, longitude],
    positions: [[latitude, longitude]],
    title: priority ? 'Priority black spot' : 'Recorded accident spot',
    details: `${plural(crashes, 'serious accident')} and ${plural(deaths, 'death')} from 2018 to 2020.`
  }
}

export function readMohali([latitude, longitude, name, crashes, deaths], index) {
  return {
    id: `mohali-${index}`,
    source: 'mohali',
    style: 'priority',
    riskLevel: 'BlackSpot',
    crashes,
    roadName: name,
    point: [latitude, longitude],
    positions: [[latitude, longitude]],
    title: 'Police black spot',
    details: `${plural(crashes, 'accident')} and ${plural(deaths, 'death')} from 2016 to 2018.`
  }
}

export function readNews([latitude, longitude, name, month, killed], index) {
  const when = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })
  return {
    id: `news-${index}`,
    source: 'news',
    style: 'news',
    // One crash is not enough for a rating.
    riskLevel: null,
    roadName: name,
    point: [latitude, longitude],
    title: 'Deadly crash in the news',
    details: `${plural(killed, 'person').replace('persons', 'people')} died, reported in ${when}. One crash does not make a black spot. The position is approximate.`
  }
}

const CELL = 0.01
const cellKey = (row, column) => `${row}:${column}`

// Finds the spots that a route passes, in driving order, as { road, from, to }. The route is
// put into small map squares first, so that a long route stays quick with thousands of spots.
export function findSpotsOnRoute({ path, distances, length }, spots, limit = 100) {
  const squares = new Map()
  // A little more than `limit` metres, so that a spot next to a square's edge is found too.
  const margin = (limit / 111000) * 1.3
  for (let i = 1; i < path.length; i += 1) {
    const [a, b] = [path[i - 1], path[i]]
    const range = axis => [
      Math.floor((Math.min(a[axis], b[axis]) - margin) / CELL),
      Math.floor((Math.max(a[axis], b[axis]) + margin) / CELL)
    ]
    const [rows, columns] = [range(0), range(1)]
    for (let row = rows[0]; row <= rows[1]; row += 1) {
      for (let column = columns[0]; column <= columns[1]; column += 1) {
        const key = cellKey(row, column)
        if (squares.has(key)) squares.get(key).push(i)
        else squares.set(key, [i])
      }
    }
  }

  return spots
    .flatMap(spot => {
      const [latitude, longitude] = spot.point
      const pieces = squares.get(cellKey(Math.floor(latitude / CELL), Math.floor(longitude / CELL)))
      let best = { distance: Infinity }
      for (const i of pieces ?? []) {
        const { share, distance } = nearestOnSegment(spot.point, path[i - 1], path[i])
        if (distance < best.distance) {
          best = { distance, along: distances[i - 1] + (distances[i] - distances[i - 1]) * share }
        }
      }
      if (best.distance > limit) return []
      const { halfLength } = sources[spot.source]
      return [{
        road: spot,
        from: Math.max(0, best.along - halfLength),
        to: Math.min(length, best.along + halfLength)
      }]
    })
    .sort((a, b) => a.from - b.from)
}

// One line about the spots that do not give a warning, or '' when there are none.
export function describeSpots(found) {
  const recorded = found.filter(({ road }) => road.style === 'recorded').length
  const news = found.filter(({ road }) => road.style === 'news').length
  return [
    recorded > 0 && plural(recorded, 'recorded accident spot'),
    news > 0 && `${news} deadly ${news === 1 ? 'crash' : 'crashes'} in the news (2022 and 2023)`
  ].filter(Boolean).join(' and ')
}

// "A, B, C and 12 more", so that a long route does not fill the screen with names.
export function shortenList(names, limit = 3) {
  return names.length <= limit
    ? names.join(', ')
    : `${names.slice(0, limit).join(', ')} and ${names.length - limit} more`
}
