import { getRiskColor, getRoadPositions } from '../roadUtils'

function RoadList({ roads, selectedId, onSelect }) {
  return (
    <aside className="road-list" aria-label="Road list">
      <h2>Roads ({roads.length})</h2>
      <ul>
        {roads.map(road => {
          const canShow = getRoadPositions(road) !== null

          return (
            <li key={road.id}>
              <button
                type="button"
                className="road-item"
                aria-pressed={road.id === selectedId}
                disabled={!canShow}
                onClick={() => onSelect(road.id)}
              >
                <i style={{ backgroundColor: getRiskColor(road.riskLevel) }} />
                <span>
                  <strong>{road.roadName}</strong>
                  <small>
                    {road.riskLevel} risk · score {road.riskScore ?? 'unknown'}
                  </small>
                  {!canShow && <small>No valid map coordinates</small>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

export default RoadList
