import { useEffect } from 'react'
import L from 'leaflet'
import { useMap } from 'react-leaflet'
import { getHeadingAt, getPointAt, getTurnBetween } from '../geo'

const SMOOTH_MS = 260
const TRAIL_MS = 120
const arrow =
  '<div class="car"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#fff"/>' +
  '<path d="M24 9 35 36l-11-6-11 6z" fill="#1a5fe0"/></svg></div>'

// The moving arrow. It is drawn outside React on every screen refresh, so it
// glides along the road instead of jumping each time a new position arrives.
// carRef.current is { along } on the route, or { point } when away from it.
function MapCar({ route, carRef, following, leftSpace, topSpace }) {
  const map = useMap()

  useEffect(() => {
    const { path, distances } = route
    const marker = L.marker(path[0], {
      icon: L.divIcon({ html: arrow, className: '', iconSize: [48, 48] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000
    })
    const trail = L.polyline([], { color: '#9aa7b5', weight: 7, interactive: false }).addTo(map)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let along = null
    let heading = 0
    let last = performance.now()
    let trailAt = 0
    let frame

    function draw(now) {
      frame = requestAnimationFrame(draw)
      const car = carRef.current
      const share = still ? 1 : 1 - Math.exp(-(now - last) / SMOOTH_MS)
      last = now
      if (!car) return

      let point = car.point
      if (!point) {
        along = along === null ? car.along : along + (car.along - along) * share
        point = getPointAt(path, distances, along)
        heading += getTurnBetween(heading, getHeadingAt(path, distances, along)) * share
        if (now - trailAt > TRAIL_MS) {
          trailAt = now
          trail.setLatLngs([...path.filter((_, i) => distances[i] < along), point])
        }
      }

      marker.setLatLng(point)
      if (!map.hasLayer(marker)) marker.addTo(map)
      marker.getElement().firstChild.style.transform = `rotate(${heading}deg)`
    }

    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      marker.remove()
      trail.remove()
    }
  }, [map, route, carRef])

  // Keep the arrow in the middle of the free part of the map.
  useEffect(() => {
    if (!following) return
    let frame
    let zooming = false
    const setZooming = event => { zooming = event.type === 'zoomstart' }
    const getCenter = zoom => {
      const car = carRef.current
      const middle = map.project(
        car.point ?? getPointAt(route.path, route.distances, car.along), zoom
      )
      return map.unproject(middle.subtract([leftSpace / 2, topSpace / 2]), zoom)
    }
    let center = null

    function follow() {
      frame = requestAnimationFrame(follow)
      if (!carRef.current || zooming) return
      if (!center) {
        center = getCenter(Math.max(map.getZoom(), 16))
        map.setView(center, Math.max(map.getZoom(), 16), { animate: false })
        return
      }
      const target = getCenter(map.getZoom())
      center = L.latLng(
        center.lat + (target.lat - center.lat) * 0.08,
        center.lng + (target.lng - center.lng) * 0.08
      )
      map.panTo(center, { animate: false })
    }

    map.on('zoomstart zoomend', setZooming)
    frame = requestAnimationFrame(follow)
    return () => {
      cancelAnimationFrame(frame)
      map.off('zoomstart zoomend', setZooming)
    }
  }, [map, route, carRef, following, leftSpace, topSpace])

  return null
}

export default MapCar
