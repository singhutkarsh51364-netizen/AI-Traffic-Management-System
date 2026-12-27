import { useState } from 'react'
import PageHeader from './PageHeader'
import RoadList from './RoadList'
import RoadMap from './RoadMap'
import { getRoadPositions, riskColors } from '../roadUtils'
import { useRoads } from '../useRoads'

function Dashboard({ user, onLogout, onSessionEnd }) {
  const roadData = useRoads(onSessionEnd)
  const { roads, error, loading } = roadData
  const [selectedId, setSelectedId] = useState(null)
  // A new object on every list click, so clicking the same road works again.
  const [focus, setFocus] = useState(null)

  function selectFromList(id) {
    setSelectedId(id)
    setFocus({ id })
  }

  const mappedRoads = roads.filter(road => getRoadPositions(road) !== null)

  return (
    <main className="dashboard">
      <PageHeader
        title="Traffic Risk Dashboard"
        subtitle="Road conditions and rule-based risk scores"
        user={user}
        onLogout={onLogout}
        roadData={roadData}
      />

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
