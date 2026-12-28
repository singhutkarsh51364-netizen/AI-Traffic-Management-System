import { Popup } from 'react-leaflet'
import { formatDate } from '../roadUtils'
import { isReported, riskMessages } from '../tripService'

function PlacePopup({ place }) {
  const official = place.riskLevel === 'BlackSpot'
  return (
    <Popup>
      <strong>{place.roadName}</strong>
      <p>{riskMessages[place.riskLevel]}</p>
      {place.details && <p>{place.details}</p>}
      <p>
        {official
          ? 'The number of accidents here is not published.'
          : 'Sent by a user and approved by the Admin. Not an official record.'}
      </p>
      {place.isApproximate && <p>The position on the map is approximate.</p>}
      <p>
        {place.sourceUrl ? (
          <a href={place.sourceUrl} target="_blank" rel="noreferrer">{place.sourceName}</a>
        ) : (
          'User report'
        )}
        , {formatDate(place.date)}
      </p>
    </Popup>
  )
}

function RoadPopup({ road }) {
  if (isReported(road)) return <PlacePopup place={road} />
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
