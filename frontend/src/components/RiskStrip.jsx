import { getRiskColor } from '../roadUtils'

// The whole route as one bar. Colored parts have risk data; grey has none.
// The same facts are always written as text beside it.
function RiskStrip({ route, areas, along }) {
  const percent = metres => `${(metres / route.length) * 100}%`

  return (
    <div className="risk-strip" aria-hidden="true">
      {areas
        .filter(({ road }) => road.riskLevel !== 'Unknown')
        .map(({ road, from, to }) => (
          <i
            key={road.id}
            style={{
              left: percent(from),
              width: percent(to - from),
              backgroundColor: getRiskColor(road.riskLevel)
            }}
          />
        ))}
      {along !== undefined && <b style={{ left: percent(along) }} />}
    </div>
  )
}

export default RiskStrip
