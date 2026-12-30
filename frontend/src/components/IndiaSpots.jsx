import { useEffect } from 'react'
import L from 'leaflet'
import { useMap } from 'react-leaflet'
import { sources, spotColors } from '../indiaPlaces'

function createPopup({ roadName, title, details, source }) {
  const box = document.createElement('div')
  const add = (tag, text) => {
    const element = document.createElement(tag)
    element.textContent = text
    box.append(element)
    return element
  }
  add('strong', roadName)
  add('p', title)
  add('p', details)
  const link = document.createElement('a')
  link.href = sources[source].url
  link.target = '_blank'
  link.rel = 'noreferrer'
  link.textContent = sources[source].name
  add('p', 'Source: ').append(link)
  return box
}

// Thousands of dots, drawn on one canvas so that the map stays quick.
function IndiaSpots({ spots, clickable }) {
  const map = useMap()

  useEffect(() => {
    const renderer = L.canvas({ padding: 0.3 })
    // Priority black spots are drawn last, on top of the others.
    const order = ['news', 'recorded', 'priority']
    const layer = L.layerGroup(
      [...spots]
        .sort((a, b) => order.indexOf(a.style) - order.indexOf(b.style))
        .map(spot => {
          const dot = L.circleMarker(spot.point, {
            renderer,
            radius: spot.style === 'priority' ? 7 : 4,
            color: '#fff',
            weight: 1,
            fillColor: spotColors[spot.style],
            fillOpacity: 0.85,
            interactive: clickable
          })
          return clickable ? dot.bindPopup(() => createPopup(spot)) : dot
        })
    ).addTo(map)

    return () => {
      layer.remove()
      renderer.remove()
    }
  }, [map, spots, clickable])

  return null
}

export default IndiaSpots
