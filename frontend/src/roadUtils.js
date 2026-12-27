// Shared helpers for showing road risk. Colours match the map legend.
export const riskColors = {
  High: '#dc2626',
  Medium: '#eab308',
  Low: '#16a34a',
  Unknown: '#64748b'
}

export function getRiskColor(level) {
  return riskColors[level] ?? riskColors.Unknown
}

function isValidPoint(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  )
}

// Returns [[lat, lng], [lat, lng]], or null when the road cannot be drawn.
export function getRoadPositions(road) {
  const { startLatitude, startLongitude, endLatitude, endLongitude } = road

  if (
    !isValidPoint(startLatitude, startLongitude) ||
    !isValidPoint(endLatitude, endLongitude)
  ) {
    return null
  }

  return [
    [startLatitude, startLongitude],
    [endLatitude, endLongitude]
  ]
}

export function formatDate(value) {
  if (!value) return 'No record'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'No record'
    : date.toLocaleDateString('en-IN', { dateStyle: 'medium' })
}

export function formatDateTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatAge(value) {
  if (!value) return 'no record'
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000)
  if (days < 1) return 'less than a day old'
  return days === 1 ? '1 day old' : `${days} days old`
}

// Current local time in the form that <input type="datetime-local"> needs.
export function getLocalNow() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
