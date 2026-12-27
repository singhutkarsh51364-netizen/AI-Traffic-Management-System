import { useState } from 'react'
import Icon from './Icon'
import { searchPlaces } from '../tripService'

// Lets the user choose one place: by name, by GPS, or by clicking the map.
function PlaceField({ title, place, picking, onPick, onChange }) {
  const [text, setText] = useState(null) // null shows the chosen place
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function choose(newPlace) {
    setResults([])
    setText(null)
    setOpen(false)
    setMessage('')
    onChange(newPlace)
  }

  async function handleSearch(event) {
    event.preventDefault()
    if (!text) return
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

  function leave(event) {
    if (event.currentTarget.contains(event.relatedTarget)) return
    setOpen(false)
    setText(null)
  }

  const [name, ...area] = (place?.label ?? '').split(', ')

  return (
    <section className="place" onFocus={() => setOpen(true)} onBlur={leave}>
      <form onSubmit={handleSearch}>
        <span className={`place-dot ${title === 'Start' ? 'start' : 'end'}`} />
        <input
          aria-label={title}
          title={place?.label}
          placeholder={title === 'Start' ? 'Choose a starting point' : 'Where to?'}
          value={text ?? [name, area[0]].filter(Boolean).join(', ')}
          minLength={3}
          maxLength={100}
          required
          autoComplete="off"
          onClick={() => setOpen(true)}
          onFocus={event => event.target.select()}
          onChange={event => {
            setText(event.target.value)
            setOpen(true)
          }}
        />
        <button type="submit" className="icon-button" disabled={busy || !text} aria-label={`Search ${title.toLowerCase()}`}>
          <Icon name="search" />
        </button>
      </form>

      {picking && <p className="hint" role="status">Now click the map to set this place.</p>}
      {busy && <p className="hint" role="status">Looking...</p>}
      {message && <p className="hint" role="alert">{message}</p>}

      {open && (
        // Keeps the focus in the search box, so the list stays open for the click.
        <ul className="results" onMouseDown={event => event.preventDefault()}>
          {results.map(result => {
            const [first, ...rest] = result.label.split(', ')
            return (
              <li key={`${result.label}${result.point}`}>
                <button type="button" onClick={() => choose(result)}>
                  <Icon name="pin" />
                  <span><strong>{first}</strong><small>{rest.join(', ')}</small></span>
                </button>
              </li>
            )
          })}
          {text && results.length === 0 && !busy && (
            <li className="hint">Press Enter to search.</li>
          )}
          <li>
            <button type="button" onClick={findMyLocation} disabled={busy}>
              <Icon name="locate" /> Use my location
            </button>
          </li>
          <li>
            <button
              type="button"
              aria-pressed={picking}
              onClick={() => {
                setMessage('')
                setResults([])
                setOpen(false)
                onPick()
              }}
            >
              <Icon name="pin" /> {picking ? 'Cancel choosing on the map' : 'Choose on the map'}
            </button>
          </li>
        </ul>
      )}
    </section>
  )
}

export default PlaceField
