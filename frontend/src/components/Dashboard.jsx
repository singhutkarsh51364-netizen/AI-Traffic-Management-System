import { useEffect, useState } from 'react'
import RoadList from './RoadList'
import RoadMap from './RoadMap'
import { getRoadPositions, riskColors } from '../roadUtils'

function Dashboard({ user, onLogout, onSessionEnd }) {
  const [roads, setRoads] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadedAt, setLoadedAt] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  // A new object on every list click, so clicking the same road works again.
  const [focus, setFocus] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRoads() {
      try {
        const response = await fetch('/api/road-risk', {
          signal: controller.signal
        })

        if (response.status === 401) {
          onSessionEnd()
          return
        }

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`)
        }

        setRoads(await response.json())
        setLoadedAt(new Date())
        setError('')
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Cannot load road data. Check that the C# API is running, then press Refresh.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRoads()
    return () => controller.abort()
  }, [refreshCount, onSessionEnd])

  function refresh() {
    setLoading(true)
    setRefreshCount(count => count + 1)
  }

  function selectFromList(id) {
    setSelectedId(id)
    setFocus({ id })
  }

  const mappedRoads = roads.filter(road => getRoadPositions(road) !== null)

  return (
    <main className="dashboard">
      <header className="page-header">
        <div>
          <h1>Traffic Risk Dashboard</h1>
          <p>Road conditions and rule-based risk scores</p>
        </div>
        <div className="refresh">
          {loadedAt && (
            <small>Loaded at {loadedAt.toLocaleTimeString('en-IN')}</small>
          )}
          <button type="button" className="button" onClick={refresh} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <span>{user.username} ({user.role})</span>
          <button type="button" className="button secondary" onClick={onLogout}>
            Log out
          </button>
        </div>
      </header>

      <div className="legend">
        {Object.entries(riskColors).map(([level, color]) => (
          <span key={level}>
            <i style={{ backgroundColor: color }} />
            {level}
          </span>
        ))}
      </div>

      {error && <p role="alert" className="error">{error}</p>}

      {!loading && !error && mappedRoads.length === 0 && (
        <p>No roads with valid coordinates are available.</p>
      )}

      <div className="map-layout">
        <RoadList
          roads={roads}
          selectedId={selectedId}
          onSelect={selectFromList}
        />
        <RoadMap roads={mappedRoads} focus={focus} onSelect={setSelectedId} />
      </div>

      <p className="note">
        Demo map: the roads use sample data and placeholder coordinates, so the
        straight lines do not follow real roads. Traffic records are historical,
        not live. Scores come from simple rules and are not accident
        probabilities.
      </p>
    </main>
  )
}

export default Dashboard
