import { useState } from 'react'
import { callApi } from '../../api'
import { formatDate, formatDateTime, parsePath } from '../../roadUtils'
import { useRecords } from '../../useRecords'

function getMapLink(path) {
  const [point] = parsePath(path)
  return point && `https://www.openstreetmap.org/?mlat=${point[0]}&mlon=${point[1]}#map=17/${point[0]}/${point[1]}`
}

// Accident reports from users wait here until the Admin approves or deletes them.
function ReportsAdmin() {
  const { records, error, loading, reload } = useRecords('accident-places/all')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  async function change(path, method, success) {
    setBusy(true)
    setMessage(null)
    try {
      await callApi(path, { method })
      setMessage({ text: success })
      reload()
    } catch (changeError) {
      setMessage({ text: changeError.message, bad: true })
    }
    setBusy(false)
  }

  function remove(place) {
    if (!window.confirm(`Delete "${place.name}"? This cannot be undone.`)) return
    change(`accident-places/${place.id}`, 'DELETE', 'Deleted.')
  }

  const groups = [
    ['Waiting for you', records.filter(place => !place.isApproved)],
    ['On the map', records.filter(place => place.isApproved)]
  ]

  return (
    <>
      {error && <p role="alert" className="error">{error}</p>}
      {message && (
        <p role="alert" className={message.bad ? 'error' : 'success'}>{message.text}</p>
      )}
      {groups.map(([title, places]) => (
        <section className="panel" key={title}>
          <h2>{title} ({places.length})</h2>
          {loading && <p>Loading...</p>}
          {!loading && !error && places.length === 0 && <p>Nothing here.</p>}
          {places.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Place</th><th>Date</th><th>Details</th><th>From</th><th></th></tr>
                </thead>
                <tbody>
                  {places.map(place => (
                    <tr key={place.id}>
                      <td>
                        {place.name}<br />
                        <a href={getMapLink(place.path)} target="_blank" rel="noreferrer">See on map</a>
                      </td>
                      <td>
                        {place.kind === 'UserReport' ? formatDateTime(place.date) : formatDate(place.date)}
                      </td>
                      <td>{place.details}</td>
                      <td>{place.sourceName ?? `User: ${place.submittedBy}`}</td>
                      <td>
                        <div className="actions">
                          {!place.isApproved && (
                            <button
                              type="button"
                              className="button"
                              disabled={busy}
                              onClick={() =>
                                change(`accident-places/${place.id}/approve`, 'POST', 'Approved. It is on the map now.')
                              }
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            className="button secondary"
                            disabled={busy}
                            onClick={() => remove(place)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
      <p className="note">
        Approve a report only after you have checked it, for example in the news or with the
        police. Approved reports are shown as user reports, not as official records.
      </p>
    </>
  )
}

export default ReportsAdmin
