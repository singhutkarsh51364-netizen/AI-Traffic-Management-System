import { Popup } from 'react-leaflet'
import { formatDate } from '../roadUtils'

function RoadPopup({ road }) {
  return (
    <Popup>
      <strong>{road.roadName}</strong>
      <p>{road.city} · {road.roadType}</p>
      <p>Risk: {road.riskLevel}</p>
      <p>Score: {road.riskScore ?? 'Unknown'}</p>
      <p>Vehicles counted: {road.vehicleCount ?? 'Unknown'}</p>
      <p>
        Average speed:{' '}
        {road.averageSpeed == null ? 'Unknown' : `${road.averageSpeed} km/h`}
      </p>
      <p>Congestion: {road.congestionLevel ?? 'Unknown'}</p>
      <p>Recorded accidents: {road.accidentCount}</p>
      <p>Traffic recorded: {formatDate(road.trafficRecordedAt)} (not live)</p>
      <strong>Risk reasons</strong>
      <ul>
        {road.reasons.map(reason => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </Popup>
  )
}

export default RoadPopup
