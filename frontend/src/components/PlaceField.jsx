import { useState } from 'react'
import { searchPlaces } from '../tripService'

// Lets the user choose one place: by name, by GPS, or by clicking the map.
function PlaceField({ title, place, picking, onPick, onChange }) {
  const [text, setText] = useState('')
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function choose(newPlace) {
    setResults([])
    setText('')
    setMessage('')
    onChange(newPlace)
  }

  async function handleSearch(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setResults([])
    try {
      const places = await searchPlaces(text.trim())
      setResults(places)
      if (places.length === 0) {
        setMessage('No place found. Try another name, or choose on the map.')
      }
    } catch {
      setMessage('Place search is not available now. Choose on the map instead.')
    }
    setBusy(false)
  }

  function findMyLocation() {
    if (!navigator.geolocation) {
      setMessage('This browser cannot share your location.')
      return
    }
    setBusy(true)
    setMessage('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false)
        choose({ label: 'My location', point: [coords.latitude, coords.longitude] })
      },
      () => {
        setBusy(false)
        setMessage('Your location is blocked or not available. Choose on the map instead.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  return (
    <section className="place">
      <h2>{title}</h2>
      <p className={place ? 'chosen' : ''}>{place?.label ?? 'Not chosen yet'}</p>

      <form onSubmit={handleSearch}>
        <input
          aria-label={`Search ${title.toLowerCase()}`}
          placeholder="Type a place, then Search"
          value={text}
          minLength={3}
          maxLength={100}
          required
          onChange={event => setText(event.target.value)}
        />
        <button type="submit" className="button" disabled={busy}>
          {busy ? 'Wait...' : 'Search'}
        </button>
      </form>

      <div className="place-actions">
        <button type="button" className="button secondary" onClick={findMyLocation} disabled={busy}>
          My location
        </button>
        <button
          type="button"
          className="button secondary"
          aria-pressed={picking}
          onClick={() => {
            setMessage('')
            setResults([])
            onPick()
          }}
        >
          {picking ? 'Now click the map' : 'Choose on map'}
        </button>
      </div>

      {message && <p role="alert">{message}</p>}
      {results.length > 0 && (
        <ul className="results">
          {results.map(result => (
            <li key={`${result.label}${result.point}`}>
              <button type="button" onClick={() => choose(result)}>{result.label}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default PlaceField
