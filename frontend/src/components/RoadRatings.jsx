import { shortenList } from '../indiaPlaces'
import { formatDistance, ratePart, riskMessages } from '../tripService'

// One line for every road of the route, in driving order.
function RoadRatings({ route, areas, isDemo }) {
  return (
    <details open>
      <summary>Rating of every road</summary>
      {isDemo && (
        <p className="hint">
          These ratings use made-up demo records. They say nothing about the real roads.
        </p>
      )}
      <ul className="ratings">
        {route.parts.map(part => {
          const { level, metres, records } = ratePart(part, areas)
          return (
            <li key={part.from}>
              <span>
                {part.name}
                <small>
                  {formatDistance(part.to - part.from)}
                  {level !== 'Unknown' &&
                    `, close to ${shortenList(records)} for ${formatDistance(metres)}`}
                </small>
              </span>
              <strong className={`level ${level.toLowerCase()}`}>{riskMessages[level]}</strong>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

export default RoadRatings
