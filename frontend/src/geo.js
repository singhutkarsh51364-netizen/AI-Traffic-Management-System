// Distance and route maths. Points are [latitude, longitude]; distances are metres.
const EARTH_RADIUS = 6371000
const toRadians = degrees => (degrees * Math.PI) / 180

export function distanceBetween(a, b) {
  const latitudeChange = toRadians(b[0] - a[0])
  const longitudeChange = toRadians(b[1] - a[1])
  const h =
    Math.sin(latitudeChange / 2) ** 2 +
    Math.cos(toRadians(a[0])) *
      Math.cos(toRadians(b[0])) *
      Math.sin(longitudeChange / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h))
}

// Closest place to `point` on the straight line from `a` to `b`.
function nearestOnSegment(point, a, b) {
  // Over short distances the ground can be treated as flat.
  const xScale = EARTH_RADIUS * Math.cos(toRadians(point[0]))
  const flat = p => [
    toRadians(p[1] - point[1]) * xScale,
    toRadians(p[0] - point[0]) * EARTH_RADIUS
  ]
  const [ax, ay] = flat(a)
  const [bx, by] = flat(b)
  const dx = bx - ax
  const dy = by - ay
  const lengthSquared = dx * dx + dy * dy
  const share =
    lengthSquared === 0
      ? 0
      : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / lengthSquared))

  return { share, distance: Math.hypot(ax + share * dx, ay + share * dy) }
}

// Distance from the start of the path to each of its points.
export function getCumulativeDistances(path) {
  const distances = [0]
  for (let i = 1; i < path.length; i += 1) {
    distances.push(distances[i - 1] + distanceBetween(path[i - 1], path[i]))
  }
  return distances
}

export function getPointAt(path, distances, along) {
  const next = distances.findIndex(distance => distance >= along)
  if (next === -1) return path[path.length - 1]
  if (next === 0) return path[0]

  const length = distances[next] - distances[next - 1]
  const share = length === 0 ? 0 : (along - distances[next - 1]) / length
  const [a, b] = [path[next - 1], path[next]]
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
}

// The part of the path between two distances.
export function getPathBetween(path, distances, from, to) {
  return [
    getPointAt(path, distances, from),
    ...path.filter((_, index) => distances[index] > from && distances[index] < to),
    getPointAt(path, distances, to)
  ]
}

// Direction of travel at a place on the path, in degrees clockwise from north.
export function getHeadingAt(path, distances, along) {
  const total = distances[distances.length - 1]
  const a = getPointAt(path, distances, Math.max(0, Math.min(along, total - 1) - 8))
  const b = getPointAt(path, distances, Math.min(total, along + 8))
  const east = (b[1] - a[1]) * Math.cos(toRadians(a[0]))
  return ((Math.atan2(east, b[0] - a[0]) * 180) / Math.PI + 360) % 360
}

// The shortest turn from one heading to another: -180 to 180 degrees.
export function getTurnBetween(from, to) {
  return ((((to - from) % 360) + 540) % 360) - 180
}

// Finds how far along the path a GPS position is, and how far off the path.
export function locateOnPath(path, distances, point) {
  let best = { along: 0, distance: Infinity }
  for (let i = 1; i < path.length; i += 1) {
    const { share, distance } = nearestOnSegment(point, path[i - 1], path[i])
    if (distance < best.distance) {
      best = {
        along: distances[i - 1] + (distances[i] - distances[i - 1]) * share,
        distance
      }
    }
  }
  return best
}

// Returns the part of the path that is close to a road or a single point, as { from, to },
// or null when the path never comes within `limit` metres of the road.
export function findNearbyStretch(path, distances, road, limit) {
  const total = distances[distances.length - 1]
  const step = 20
  let from = null
  let to = null
  const isNear = point =>
    road.some((start, i) =>
      (i === 0 || i < road.length - 1) &&
      nearestOnSegment(point, start, road[i + 1] ?? start).distance <= limit
    )

  for (let along = 0; along < total + step; along += step) {
    const position = Math.min(along, total)
    const point = getPointAt(path, distances, position)
    if (isNear(point)) {
      from ??= position
      to = position
    }
  }

  return from === null ? null : { from, to }
}
