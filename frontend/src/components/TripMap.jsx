import { useEffect, useState } from 'react'
import L from 'leaflet'
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
  useMapEvents
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import Icon from './Icon'
import IndiaSpots from './IndiaSpots'
import MapCar from './MapCar'
import RoadPopup from './RoadPopup'
import { getPathBetween, getPointAt } from '../geo'
import { getRiskColor, getRoadPositions } from '../roadUtils'
import { describeBends, getRatedStretches, riskMessages } from '../tripService'

const defaultCenter = [28.672, 77.4615]

const pin = color =>
  L.divIcon({
    className: '',
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    tooltipAnchor: [0, -36],
    html:
      `<svg class="map-pin" viewBox="0 0 30 40"><path d="M15 38S28 24 28 14.500a13 13 0 0 0-26 0C2 24 15 38 15 38z" fill="${color}" stroke="#fff" stroke-width="2"/>` +
      '<circle cx="15" cy="14.500" r="5" fill="#fff"/></svg>'
  })
const startIcon = L.divIcon({
  className: '',
  iconSize: [22, 22],
  tooltipAnchor: [0, -10],
  html: '<div class="map-start"></div>'
})
const endIcon = pin('#d93025')
const warningIcons = Object.fromEntries(
  ['High', 'Medium', 'BlackSpot', 'UserReport'].map(level => [
    level,
    L.divIcon({
      className: '',
      iconSize: [32, 32],
      popupAnchor: [0, -14],
      html: `<div class="map-warning ${level.toLowerCase()}">!</div>`
    })
  ])
)

const bendIcon = L.divIcon({
  className: '',
  iconSize: [22, 22],
  html: '<div class="map-bend"></div>'
})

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

function FitPoints({ points, leftSpace, active }) {
  const map = useMap()

  useEffect(() => {
    if (!active || points.length === 0) return
    map.flyToBounds(points, {
      paddingTopLeft: [leftSpace + 50, 60],
      paddingBottomRight: [50, 50],
      maxZoom: 16,
      duration: 0.8
    })
    return () => map.stop()
  }, [map, points, leftSpace, active])

  return null
}

// The map must be told when the space around it changes, such as on a phone
// when the panel below it grows.
function WatchSize() {
  const map = useMap()

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }))
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])

  return null
}

function UserDrag({ onDrag }) {
  useMapEvents({ dragstart: onDrag })
  return null
}

function Place({ place, name, icon }) {
  if (!place) return null
  return (
    <Marker position={place.point} icon={icon} interactive={false} keyboard={false}>
      <Tooltip permanent direction="top">{name}</Tooltip>
    </Marker>
  )
}

// A road from the records has two ends. A reported place has one or many points.
const getMiddle = points => {
  if (points.length !== 2) return points[Math.floor(points.length / 2)]
  const [a, b] = points
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
}

// `points` decides what the map zooms to. It must keep the same identity
// between renders unless the map should move. `leftSpace` is the width of the
// panel that covers the left side of the map, and `topSpace` is the height of
// the turn banner over it on a phone. `routeAreas` are the rated roads on the chosen route.
// `spots` are the real accident places of India, drawn as dots.
function TripMap({
  areas,
  routeAreas = [],
  spots,
  start,
  end,
  reportPlace,
  endName = 'Destination',
  routes,
  selectedRoute,
  onSelectRoute,
  points,
  carRef = null,
  leftSpace = 0,
  topSpace = 0,
  picking,
  onPoint
}) {
  const [following, setFollowing] = useState(true)
  const driving = carRef !== null
  // Draw the chosen route last so that it is on top of the others.
  const order = routes
    .map((route, index) => ({ route, index }))
    .sort((a, b) => (a.index === selectedRoute) - (b.index === selectedRoute))

  return (
    <div className="map-frame">
      <MapContainer
        center={defaultCenter}
        zoom={14}
        zoomControl={false}
        className="traffic-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Routes: <a href="https://project-osrm.org/">OSRM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          keepBuffer={4}
        />
        <ZoomControl position="bottomright" />
        <IndiaSpots spots={spots} clickable={!picking} />

        {areas.map(road => (
          <Polyline
            key={`${road.id}-${picking}`}
            positions={getRoadPositions(road)}
            interactive={!picking}
            pathOptions={{ color: getRiskColor(road.riskLevel), weight: 24, opacity: 0.4 }}
          >
            <RoadPopup road={road} />
          </Polyline>
        ))}

        {order.flatMap(({ route, index }) => {
          const chosen = index === selectedRoute
          const events = { click: () => onSelectRoute(index) }
          return [
            <Polyline
              key={`${index}-${chosen}-edge`}
              positions={route.path}
              interactive={!picking}
              pathOptions={{ color: chosen ? '#123f9c' : '#6f8bb5', weight: 11 }}
              eventHandlers={events}
            />,
            <Polyline
              key={`${index}-${chosen}`}
              positions={route.path}
              interactive={!picking}
              pathOptions={{ color: chosen ? '#3f83ff' : '#b4c8ea', weight: 7 }}
              eventHandlers={events}
            />
          ]
        })}

        {routes[selectedRoute] &&
          getRatedStretches(routeAreas).map(({ level, from, to }) => (
            <Polyline
              key={`${selectedRoute}-${from}-${level}`}
              positions={getPathBetween(
                routes[selectedRoute].path,
                routes[selectedRoute].distances,
                from,
                to
              )}
              interactive={false}
              pathOptions={{ color: getRiskColor(level), weight: 7 }}
            />
          ))}

        {areas.map(road => (
          <Marker
            key={`${road.id}-${picking}`}
            position={getMiddle(getRoadPositions(road))}
            icon={warningIcons[road.riskLevel]}
            interactive={!picking}
            title={`${riskMessages[road.riskLevel]}: ${road.roadName}`}
            alt={`${riskMessages[road.riskLevel]}: ${road.roadName}`}
          >
            <RoadPopup road={road} />
          </Marker>
        ))}

        {routes[selectedRoute]?.bends.map(bend => (
          <Marker
            key={`${selectedRoute}-bend-${bend.from}`}
            position={getPointAt(
              routes[selectedRoute].path,
              routes[selectedRoute].distances,
              (bend.from + bend.to) / 2
            )}
            icon={bendIcon}
            interactive={!picking}
            title={describeBends(bend)}
            alt={describeBends(bend)}
          >
            <Tooltip direction="top">{describeBends(bend)}</Tooltip>
          </Marker>
        ))}

        <Place place={start} name="Start" icon={startIcon} />
        <Place place={end} name={endName} icon={endIcon} />
        <Place place={reportPlace} name="Accident" icon={endIcon} />
        {driving && (
          <MapCar
            route={routes[selectedRoute]}
            carRef={carRef}
            following={following}
            leftSpace={leftSpace}
            topSpace={topSpace}
          />
        )}

        <WatchSize />
        <UserDrag onDrag={() => setFollowing(false)} />
        <MapClicks active={picking} onPoint={onPoint} />
        <FitPoints points={points} leftSpace={leftSpace} active={!driving} />
      </MapContainer>

      {driving && !following && (
        <button type="button" className="button recenter" onClick={() => setFollowing(true)}>
          <Icon name="locate" /> Re-centre
        </button>
      )}
    </div>
  )
}

export default TripMap
