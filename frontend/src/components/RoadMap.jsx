import { useEffect, useRef } from 'react'
import {
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { formatDate, getRiskColor, getRoadPositions } from '../roadUtils'

const defaultCenter = [28.672, 77.4615]

// Zooms the map to show every road. Runs again only if the coordinates change.
function FitRoads({ roads }) {
  const map = useMap()
  const pointsKey = JSON.stringify(roads.flatMap(getRoadPositions))

  useEffect(() => {
    const points = JSON.parse(pointsKey)
    if (points.length > 0) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 16 })
    }
  }, [map, pointsKey])

  return null
}

// Moves the map to the road chosen in the list and opens its popup.
function FocusRoad({ focus, roads, lines }) {
  const map = useMap()
  const handled = useRef(null)

  useEffect(() => {
    if (!focus || handled.current === focus) return
    handled.current = focus

    const road = roads.find(item => item.id === focus.id)
    if (!road) return

    map.fitBounds(getRoadPositions(road), {
      padding: [60, 60],
      maxZoom: 16,
      animate: false
    })
    lines.current.get(road.id)?.openPopup()
  }, [focus, roads, lines, map])

  return null
}

function RoadPopup({ road }) {
  return (
    <Popup>
      <strong>{road.roadName}</strong>
      <p>{road.city} · {road.roadType}</p>
      <p>Risk: {road.riskLevel}</p>
      <p>Score: {road.riskScore ?? 'Unknown'}</p>
      <p>Vehicles counted: {road.vehicleCount ?? 'Unknown'}</p>
      <p>
        Average speed:{' '}
        {road.averageSpeed == null ? 'Unknown' : `${road.averageSpeed} km/h`}
      </p>
      <p>Congestion: {road.congestionLevel ?? 'Unknown'}</p>
      <p>Recorded accidents: {road.accidentCount}</p>
      <p>Traffic recorded: {formatDate(road.trafficRecordedAt)} (not live)</p>
      <strong>Risk reasons</strong>
      <ul>
        {road.reasons.map(reason => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </Popup>
  )
}

// Expects only roads that getRoadPositions() can draw.
function RoadMap({ roads, focus, onSelect }) {
  const lines = useRef(new Map())

  return (
    <MapContainer center={defaultCenter} zoom={14} className="traffic-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {roads.map(road => (
        <Polyline
          key={road.id}
          ref={line => {
            if (line) lines.current.set(road.id, line)
            else lines.current.delete(road.id)
          }}
          positions={getRoadPositions(road)}
          pathOptions={{ color: getRiskColor(road.riskLevel), weight: 8 }}
          eventHandlers={{ click: () => onSelect(road.id) }}
        >
          <RoadPopup road={road} />
        </Polyline>
      ))}

      <FitRoads roads={roads} />
      <FocusRoad focus={focus} roads={roads} lines={lines} />
    </MapContainer>
  )
}

export default RoadMap
