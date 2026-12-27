import { useEffect, useRef } from 'react'
import {
  MapContainer,
  Polyline,
  TileLayer,
  useMap
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import RoadPopup from './RoadPopup'
import { getRiskColor, getRoadPositions } from '../roadUtils'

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

    const open = () => {
      // Another road may have been chosen while the map was moving.
      if (handled.current === focus) lines.current.get(road.id)?.openPopup()
    }
    map.closePopup()
    map.once('moveend', open)
    map.flyToBounds(getRoadPositions(road), { padding: [60, 60], maxZoom: 16, duration: 0.7 })
  }, [focus, roads, lines, map])

  return null
}

// Expects only roads that getRoadPositions() can draw.
function RoadMap({ roads, focus, onSelect }) {
  const lines = useRef(new Map())

  return (
    <div className="map-frame">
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
          pathOptions={{ color: getRiskColor(road.riskLevel), weight: 9, opacity: 0.85 }}
          eventHandlers={{ click: () => onSelect(road.id) }}
        >
          <RoadPopup road={road} />
        </Polyline>
      ))}

      <FitRoads roads={roads} />
      <FocusRoad focus={focus} roads={roads} lines={lines} />
    </MapContainer>
    </div>
  )
}

export default RoadMap
