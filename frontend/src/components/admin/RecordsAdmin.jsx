import { useState } from 'react'
import { callApi } from '../../api'
import { formatDateTime, getLocalNow } from '../../roadUtils'
import { useRecords } from '../../useRecords'

const levels = ['Low', 'Medium', 'High']

// Settings for the two kinds of record. Both pages use the same form and table.
const kinds = {
  traffic: {
    path: 'TrafficData',
    addTitle: 'Add a traffic observation',
    historyTitle: 'Traffic history',
    date: 'recordedAt',
    level: 'congestionLevel',
    levelLabel: 'Congestion',
    fields: [
      { name: 'vehicleCount', label: 'Vehicles counted', type: 'number', min: 0, max: 1000000, required: true },
      { name: 'averageSpeed', label: 'Average speed (km/h)', type: 'number', step: 'any', min: 0, max: 300, required: true }
    ]
  },
  accidents: {
    path: 'Accidents',
    addTitle: 'Add an accident record',
    historyTitle: 'Accident history',
    date: 'accidentDateTime',
    level: 'severity',
    levelLabel: 'Severity',
    fields: [
      { name: 'weatherCondition', label: 'Weather', options: ['Clear', 'Rainy', 'Foggy', 'Cloudy', 'Other'] },
      { name: 'lightCondition', label: 'Light', options: ['Daylight', 'Dawn or dusk', 'Night'] },
      { name: 'vehiclesInvolved', label: 'Vehicles involved (optional)', type: 'number', min: 1, max: 500 },
      { name: 'description', label: 'Description (optional)', maxLength: 500 }
    ]
  }
}

function getEmptyForm(kind) {
  const fields = kind.fields.map(({ name, options }) => [name, options?.[0] ?? ''])
  return {
    roadId: '',
    [kind.date]: getLocalNow(),
    [kind.level]: 'Low',
    ...Object.fromEntries(fields)
  }
}

function RecordsAdmin({ kindName, onChanged }) {
  const kind = kinds[kindName]
  const { records, error, loading, reload } = useRecords(kind.path)
  const { records: roads, error: roadsError } = useRecords('roads')
  const [form, setForm] = useState(() => getEmptyForm(kind))
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [roadFilter, setRoadFilter] = useState('')
  const [levelFilter, setLevelFilter] = useState('')

  const shown = records
    .filter(record => !roadFilter || record.roadId === Number(roadFilter))
    .filter(record => !levelFilter || record[kind.level] === levelFilter)
    .sort((a, b) => new Date(b[kind.date]) - new Date(a[kind.date]))

  async function change(action, success) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      setMessage({ text: success })
      reload()
      onChanged()
      return true
    } catch (changeError) {
      setMessage({ text: changeError.message, bad: true })
      return false
    } finally {
      setBusy(false)
    }
  }

  async function add(event) {
    event.preventDefault()
    const body = { ...form, roadId: Number(form.roadId) }
    for (const { name, type } of kind.fields) {
      if (type === 'number') body[name] = form[name] === '' ? null : Number(form[name])
    }
    const saved = await change(
      () => callApi(kind.path, { method: 'POST', body }),
      'Saved. The risk scores are updated.'
    )
    if (saved) setForm({ ...getEmptyForm(kind), roadId: form.roadId })
  }

  function remove(record) {
    const name = record.road?.roadName ?? 'this road'
    const when = formatDateTime(record[kind.date])
    if (!window.confirm(`Delete the record for ${name} from ${when}? This cannot be undone.`)) return
    change(
      () => callApi(`${kind.path}/${record.id}`, { method: 'DELETE' }),
      'Deleted. The risk scores are updated.'
    )
  }

  const update = name => event => setForm({ ...form, [name]: event.target.value })
  const roadOptions = roads.map(road => (
    <option key={road.id} value={road.id}>{road.roadName} ({road.city})</option>
  ))

  return (
    <>
      <form className="panel" onSubmit={add}>
        <h2>{kind.addTitle}</h2>
        <div className="fields">
          <label>
            Road
            <select value={form.roadId} onChange={update('roadId')} required>
              <option value="">Choose a road</option>
              {roadOptions}
            </select>
          </label>
          <label>
            Date and time
            <input
              type="datetime-local"
              min="2000-01-01T00:00"
              value={form[kind.date]}
              onChange={update(kind.date)}
              required
            />
          </label>
          <label>
            {kind.levelLabel}
            <select value={form[kind.level]} onChange={update(kind.level)}>
              {levels.map(level => <option key={level}>{level}</option>)}
            </select>
          </label>
          {kind.fields.map(({ name, label, options, ...props }) => (
            <label key={name}>
              {label}
              {options ? (
                <select value={form[name]} onChange={update(name)}>
                  {options.map(option => <option key={option}>{option}</option>)}
                </select>
              ) : (
                <input value={form[name]} onChange={update(name)} {...props} />
              )}
            </label>
          ))}
        </div>
        <div className="actions">
          <button type="submit" className="button" disabled={busy}>
            {busy ? 'Working...' : 'Add record'}
          </button>
        </div>
        {roadsError && <p role="alert" className="error">{roadsError}</p>}
        {message && (
          <p role="alert" className={message.bad ? 'error' : 'success'}>{message.text}</p>
        )}
      </form>

      <section className="panel">
        <h2>{kind.historyTitle} ({shown.length})</h2>
        <div className="filters">
          <label>
            Road
            <select value={roadFilter} onChange={event => setRoadFilter(event.target.value)}>
              <option value="">All roads</option>
              {roadOptions}
            </select>
          </label>
          <label>
            {kind.levelLabel}
            <select value={levelFilter} onChange={event => setLevelFilter(event.target.value)}>
              <option value="">All</option>
              {levels.map(level => <option key={level}>{level}</option>)}
            </select>
          </label>
        </div>

        {error && <p role="alert" className="error">{error}</p>}
        {loading && <p>Loading...</p>}
        {!loading && !error && shown.length === 0 && <p>No records to show.</p>}
        {shown.length > 0 && (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Road</th>
                  <th>{kind.levelLabel}</th>
                  {kind.fields.map(({ name, label }) => (
                    <th key={name}>{label.replace(' (optional)', '')}</th>
                  ))}
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map(record => (
                  <tr key={record.id}>
                    <td>{formatDateTime(record[kind.date])}</td>
                    <td>{record.road?.roadName ?? 'Unknown'}</td>
                    <td>
                      <span className={`level ${record[kind.level]?.toLowerCase()}`}>
                        {record[kind.level]}
                      </span>
                    </td>
                    {kind.fields.map(({ name }) => <td key={name}>{record[name] ?? ''}</td>)}
                    <td>
                      <button
                        type="button"
                        className="button secondary"
                        disabled={busy}
                        onClick={() => remove(record)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

export default RecordsAdmin
