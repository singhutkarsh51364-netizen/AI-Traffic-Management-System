import { useEffect } from 'react'
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import RoadPopup from './RoadPopup'
import { getRiskColor, getRoadPositions } from '../roadUtils'

const defaultCenter = [28.672, 77.4615]

function MapClicks({ active, onPoint }) {
  const map = useMapEvents({
    click(event) {
      if (active) onPoint([event.latlng.lat, event.latlng.wrap().lng])
    }
  })

  useEffect(() => {
    map.getContainer().style.cursor = active ? 'crosshair' : ''
  }, [map, active])

  return null
}

function FitPoints({ points }) {
  const map = useMap()

  useEffect(() => {
    if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 16 })
    else if (points.length === 1) map.setView(points[0], 15)
  }, [map, points])

  return null
}

function FollowPosition({ position }) {
  const map = useMap()
  const following = position !== null

  useEffect(() => {
    if (following) map.setZoom(16, { animate: false })
  }, [map, following])

  useEffect(() => {
    if (position) map.panTo(position, { animate: false })
  }, [map, position])

  return null
}

function Place({ place, name, color }) {
  if (!place) return null
  return (
    <CircleMarker
      center={place.point}
      radius={9}
      interactive={false}
      pathOptions={{ color: '#ffffff', weight: 3, fillColor: color, fillOpacity: 1 }}
    >
      <Tooltip permanent direction="top" offset={[0, -8]}>{name}</Tooltip>
    </CircleMarker>
  )
}

// `points` decides what the map zooms to. It must keep the same identity
// between renders unless the map should move.
function TripMap({
  areas,
  start,
  end,
  endName = 'Destination',
  routes,
  selectedRoute,
  onSelectRoute,
  points,
  position,
  picking,
  onPoint
}) {
  // Draw the chosen route last so that it is on top of the others.
  const order = routes
    .map((route, index) => ({ route, index }))
    .sort((a, b) => (a.index === selectedRoute) - (b.index === selectedRoute))

  return (
    <MapContainer center={defaultCenter} zoom={14} className="traffic-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Routes: <a href="https://project-osrm.org/">OSRM</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {order.map(({ route, index }) => (
        <Polyline
          key={`${index}-${index === selectedRoute}`}
          positions={route.path}
          interactive={!picking}
          pathOptions={
            index === selectedRoute
              ? { color: '#1d4ed8', weight: 7 }
              : { color: '#93c5fd', weight: 6 }
          }
          eventHandlers={{ click: () => onSelectRoute(index) }}
        />
      ))}

      {areas.map(road => (
        <Polyline
          key={`${road.id}-${picking}`}
          positions={getRoadPositions(road)}
          interactive={!picking}
          pathOptions={{
            color: getRiskColor(road.riskLevel),
            weight: 10,
            opacity: 0.75,
            dashArray: '2 14'
          }}
        >
          <RoadPopup road={road} />
        </Polyline>
      ))}

      <Place place={start} name="Start" color="#0f172a" />
      <Place place={end} name={endName} color="#7c3aed" />
      {position && (
        <CircleMarker
          center={position}
          radius={11}
          interactive={false}
          pathOptions={{ color: '#ffffff', weight: 4, fillColor: '#1d4ed8', fillOpacity: 1 }}
        />
      )}

      <MapClicks active={picking} onPoint={onPoint} />
      <FitPoints points={points} />
      <FollowPosition position={position} />
    </MapContainer>
  )
}

export default TripMap
