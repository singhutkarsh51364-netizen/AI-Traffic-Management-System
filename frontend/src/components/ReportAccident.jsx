import { useState } from 'react'
import PlaceField from './PlaceField'
import { callApi } from '../api'
import { getLocalNow } from '../roadUtils'

// Lets a logged-in person report an accident. The Admin checks it before anyone sees it.
function ReportAccident({ place, picking, onPick, onPlace, onClose }) {
  const [form, setForm] = useState({ name: '', date: getLocalNow(), details: '' })
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const update = name => event => setForm({ ...form, [name]: event.target.value })

  async function send(event) {
    event.preventDefault()
    if (!place) {
      setError('Choose the place first: search, use your location, or choose on the map.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const [latitude, longitude] = place.point
      await callApi('accident-places', {
        method: 'POST',
        body: { ...form, latitude, longitude }
      })
      setSent(true)
    } catch (sendError) {
      setError(sendError.message)
    }
    setBusy(false)
  }

  if (sent) {
    return (
      <section className="report">
        <p role="status" className="success">
          Thank you. The Admin will check your report before it appears on the map.
        </p>
        <button type="button" className="button secondary" onClick={onClose}>Close</button>
      </section>
    )
  }

  return (
    <section className="report" aria-label="Report an accident">
      <h2>Report an accident</h2>
      <p className="hint">In an emergency, call 112 first. This form does not send help.</p>
      <PlaceField
        title="Accident place"
        placeholder="Where did it happen?"
        place={place}
        picking={picking}
        onPick={onPick}
        onChange={onPlace}
      />
      <form onSubmit={send}>
        <div className="fields">
        <label>
          Name of the road or place
          <input value={form.name} onChange={update('name')} minLength={3} maxLength={100} required />
        </label>
        <label>
          Date and time
          <input
            type="datetime-local"
            min="2000-01-01T00:00"
            max={getLocalNow()}
            value={form.date}
            onChange={update('date')}
            required
          />
        </label>
        <label>
          What happened (optional)
          <textarea value={form.details} onChange={update('details')} maxLength={300} rows={3} />
        </label>
        </div>
        <p className="hint">Do not write names, phone numbers or number plates.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions">
          <button type="submit" className="button" disabled={busy}>
            {busy ? 'Sending...' : 'Send report'}
          </button>
          <button type="button" className="button secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </section>
  )
}

export default ReportAccident
