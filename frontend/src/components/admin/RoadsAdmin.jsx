import { useState } from 'react'
import { callApi } from '../../api'
import { getRoadPositions } from '../../roadUtils'
import { useRecords } from '../../useRecords'
import TripMap from '../TripMap'

const emptyRoad = {
  roadName: '',
  city: '',
  roadType: '',
  lengthKm: '',
  numberOfLanes: 2,
  speedLimit: '',
  isActive: true,
  startLatitude: '',
  startLongitude: '',
  endLatitude: '',
  endLongitude: ''
}
const noRoutes = []
const toNumber = value => (value === '' ? null : Number(value))

function toPlace(latitude, longitude) {
  if (latitude === '' || longitude === '') return null
  const point = [Number(latitude), Number(longitude)]
  return getRoadPositions({
    startLatitude: point[0],
    startLongitude: point[1],
    endLatitude: point[0],
    endLongitude: point[1]
  })
    ? { point }
    : null
}

function RoadsAdmin({ onChanged }) {
  const { records: roads, error, loading, reload } = useRecords('roads')
  const [form, setForm] = useState(emptyRoad)
  const [editingId, setEditingId] = useState(null)
  const [picking, setPicking] = useState(null)
  const [mapPoints, setMapPoints] = useState([])
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)

  function edit(road) {
    const values = Object.keys(emptyRoad).map(name => [name, road[name] ?? ''])
    setForm(Object.fromEntries(values))
    setEditingId(road.id)
    setMapPoints(getRoadPositions(road) ?? [])
    setPicking(null)
    setMessage(null)
  }

  function clear() {
    setForm(emptyRoad)
    setEditingId(null)
    setMapPoints([])
    setPicking(null)
  }

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    const numbers = [
      'lengthKm', 'numberOfLanes', 'speedLimit',
      'startLatitude', 'startLongitude', 'endLatitude', 'endLongitude'
    ].map(name => [name, toNumber(form[name])])

    try {
      await callApi(editingId ? `roads/${editingId}` : 'roads', {
        method: editingId ? 'PUT' : 'POST',
        body: { ...form, ...Object.fromEntries(numbers) }
      })
      setMessage({ text: `Saved ${form.roadName}.` })
      clear()
      reload()
      onChanged()
    } catch (saveError) {
      setMessage({ text: saveError.message, bad: true })
    }
    setSaving(false)
  }

  // First map click sets the start, the second sets the end.
  function handlePoint([latitude, longitude]) {
    setForm(old => ({
      ...old,
      [`${picking}Latitude`]: latitude.toFixed(6),
      [`${picking}Longitude`]: longitude.toFixed(6)
    }))
    setPicking(picking === 'start' ? 'end' : null)
  }

  const field = (name, label, props = {}) => (
    <label>
      {label}
      <input
        value={form[name]}
        onChange={event => setForm({ ...form, [name]: event.target.value })}
        {...props}
      />
    </label>
  )
  const coordinate = (name, label, limit) =>
    field(name, label, { type: 'number', step: 'any', min: -limit, max: limit })

  return (
    <>
      <form className="panel" onSubmit={save}>
        <h2>{editingId ? 'Edit road' : 'Add a road'}</h2>
        <div className="fields">
          {field('roadName', 'Road name', { required: true, maxLength: 100 })}
          {field('city', 'City', { required: true, maxLength: 100 })}
          {field('roadType', 'Road type', {
            required: true, maxLength: 50, placeholder: 'Highway, Urban Road...'
          })}
          {field('lengthKm', 'Length (km)', {
            type: 'number', step: 'any', min: 0.01, max: 5000, required: true
          })}
          {field('numberOfLanes', 'Lanes', { type: 'number', min: 1, max: 20, required: true })}
          {field('speedLimit', 'Speed limit (km/h, optional)', {
            type: 'number', step: 'any', min: 1, max: 200
          })}
          {coordinate('startLatitude', 'Start latitude', 90)}
          {coordinate('startLongitude', 'Start longitude', 180)}
          {coordinate('endLatitude', 'End latitude', 90)}
          {coordinate('endLongitude', 'End longitude', 180)}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={event => setForm({ ...form, isActive: event.target.checked })}
          />
          Active (inactive roads are hidden from the maps, but their records are kept)
        </label>

        <div className="place-actions">
          <button
            type="button"
            className="button secondary"
            aria-pressed={picking !== null}
            onClick={() => setPicking(picking ? null : 'start')}
          >
            {picking ? `Now click the ${picking} of the road` : 'Choose start and end on map'}
          </button>
        </div>
        <TripMap
          areas={noRoutes}
          routes={noRoutes}
          start={toPlace(form.startLatitude, form.startLongitude)}
          end={toPlace(form.endLatitude, form.endLongitude)}
          endName="End"
          points={mapPoints}
          position={null}
          picking={picking !== null}
          onPoint={handlePoint}
        />

        <div className="place-actions">
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add road'}
          </button>
          {editingId && (
            <button type="button" className="button secondary" onClick={clear}>Cancel</button>
          )}
        </div>
        {message && (
          <p role="alert" className={message.bad ? 'error' : 'success'}>{message.text}</p>
        )}
      </form>

      <section className="panel">
        <h2>All roads ({roads.length})</h2>
        {error && <p role="alert" className="error">{error}</p>}
        {loading && <p>Loading...</p>}
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Road</th><th>City</th><th>Type</th><th>On map</th><th>Active</th><th></th></tr>
            </thead>
            <tbody>
              {roads.map(road => (
                <tr key={road.id}>
                  <td>{road.roadName}</td>
                  <td>{road.city}</td>
                  <td>{road.roadType}</td>
                  <td>{getRoadPositions(road) ? 'Yes' : 'No coordinates'}</td>
                  <td>{road.isActive ? 'Yes' : 'No'}</td>
                  <td>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => {
                        edit(road)
                        window.scrollTo({ top: 0 })
                      }}
                    >
                      Edit<span className="sr-only"> {road.roadName}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

export default RoadsAdmin
